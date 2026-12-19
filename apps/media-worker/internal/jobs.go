package worker

import (
    "bytes"
    "context"
    "database/sql"
    "fmt"
    "log/slog"
    "os"
    "strconv"
    "strings"
    "time"

    "github.com/jackc/pgx/v5"
)

const (
    catchUpInterval = 30 * time.Second
    staleInterval   = "15 minutes"
    maxAttempts     = 2
)

type Job struct {
    ID           string
    CoachID      string
    MovementID   sql.NullString
    OriginalKey  string
    Attempts     int
}

func envOr(name, def string) string {
    if v := os.Getenv(name); v != "" {
        return v
    }
    return def
}

func boolEnv(name string, def bool) bool {
    v := os.Getenv(name)
    if v == "" {
        return def
    }
    b, err := strconv.ParseBool(v)
    if err != nil {
        return def
    }
    return b
}

// Run is the worker entrypoint: LISTEN on video_jobs plus a periodic catch-up poll.
func Run(ctx context.Context) error {
    databaseURL := envOr("DATABASE_URL", "")
    if databaseURL == "" {
        return fmt.Errorf("DATABASE_URL is required")
    }

    endpoint := envOr("GARAGE_S3_ENDPOINT", "localhost:3900")
    accessKey := envOr("GARAGE_ACCESS_KEY_ID", "")
    secretKey := envOr("GARAGE_SECRET_ACCESS_KEY", "")
    region := envOr("GARAGE_REGION", "garage")
    useSSL := boolEnv("GARAGE_USE_SSL", false)
    bucketOriginal := envOr("GARAGE_BUCKET_ORIGINAL", "fitness-videos-original")
    bucketReady := envOr("GARAGE_BUCKET_READY", "fitness-videos-ready")

    if accessKey == "" || secretKey == "" {
        return fmt.Errorf("GARAGE_ACCESS_KEY_ID and GARAGE_SECRET_ACCESS_KEY are required")
    }

    storage, err := NewStorage(endpoint, accessKey, secretKey, region, useSSL, bucketOriginal, bucketReady)
    if err != nil {
        return fmt.Errorf("storage: %w", err)
    }

    conn, err := pgx.Connect(ctx, databaseURL)
    if err != nil {
        return fmt.Errorf("connect db: %w", err)
    }
    defer conn.Close(ctx)

    if _, err := conn.Exec(ctx, "LISTEN video_jobs"); err != nil {
        return fmt.Errorf("listen: %w", err)
    }
    slog.Info("listening on video_jobs", "buckets", []string{bucketOriginal, bucketReady})

    lastCatchUp := time.Now()

    for {
        if err := ctx.Err(); err != nil {
            return err
        }

        if claimed, err := claimAndProcess(ctx, conn, storage); err != nil {
            slog.Error("claim/process failed", "err", err)
        } else if claimed {
            lastCatchUp = time.Now()
            continue
        }

        if time.Since(lastCatchUp) >= catchUpInterval {
            if claimed, err := claimAndProcess(ctx, conn, storage); err != nil {
                slog.Error("catch-up claim failed", "err", err)
            } else if claimed {
                lastCatchUp = time.Now()
                continue
            }
            lastCatchUp = time.Now()
        }

        waitCtx, cancel := context.WithTimeout(ctx, catchUpInterval)
        n, err := conn.WaitForNotification(waitCtx)
        cancel()
        if err != nil {
            if isTimeout(err) {
                continue
            }
            if ctx.Err() != nil {
                return ctx.Err()
            }
            slog.Error("wait notification", "err", err)
            continue
        }
        _ = n
        slog.Info("received notification", "channel", n.Channel, "payload", n.Payload)
    }
}

// claimAndProcess atomically claims one eligible video job and processes it.
// Returns true if a job was claimed and handled.
func claimAndProcess(ctx context.Context, conn *pgx.Conn, storage *Storage) (bool, error) {
    const claimSQL = `
        UPDATE video
        SET status = 'processing', updated_at = now()
        WHERE id = (
            SELECT id FROM video
            WHERE status = 'pending'
               OR (status = 'processing' AND updated_at < now() - $1::interval)
            ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, created_at
            LIMIT 1
            FOR UPDATE SKIP LOCKED
        )
        RETURNING id, coach_id, movement_id, original_key, attempts
    `
    var job Job
    var movementID sql.NullString
    err := conn.QueryRow(ctx, claimSQL, staleInterval).Scan(
        &job.ID, &job.CoachID, &movementID, &job.OriginalKey, &job.Attempts,
    )
    if err != nil {
        if err == pgx.ErrNoRows {
            return false, nil
        }
        return false, fmt.Errorf("claim: %w", err)
    }
    job.MovementID = movementID

    slog.Info("claimed job", "videoId", job.ID, "attempts", job.Attempts)
    return processJob(ctx, conn, storage, job)
}

func processJob(ctx context.Context, conn *pgx.Conn, storage *Storage, job Job) (bool, error) {
    tempPath, size, err := storage.Download(ctx, storage.BucketOriginal(), job.OriginalKey)
    if err != nil {
        return failJob(ctx, conn, job, err)
    }
    defer os.Remove(tempPath)

    duration, err := ProbeDuration(tempPath)
    if err != nil {
        return failJob(ctx, conn, job, err)
    }

    mp4Path := tempPath + ".mp4"
    if err := Transcode(tempPath, mp4Path); err != nil {
        return failJob(ctx, conn, job, err)
    }
    defer os.Remove(mp4Path)

    thumbPath := tempPath + ".jpg"
    if err := Thumbnail(mp4Path, thumbPath); err != nil {
        return failJob(ctx, conn, job, err)
    }
    defer os.Remove(thumbPath)

    parts := strings.SplitN(job.OriginalKey, "/", 2)
    readyPrefix := job.ID + "/"
    if len(parts) == 2 {
        readyPrefix = parts[0] + "/"
    }
    compressedKey := readyPrefix + "video.mp4"
    thumbKey := readyPrefix + "thumb.jpg"

    mp4Data, err := os.ReadFile(mp4Path)
    if err != nil {
        return failJob(ctx, conn, job, err)
    }
    thumbData, err := os.ReadFile(thumbPath)
    if err != nil {
        return failJob(ctx, conn, job, err)
    }

    if err := storage.Upload(ctx, storage.BucketReady(), compressedKey, bytes.NewReader(mp4Data), int64(len(mp4Data)), "video/mp4"); err != nil {
        return failJob(ctx, conn, job, err)
    }
    if err := storage.Upload(ctx, storage.BucketReady(), thumbKey, bytes.NewReader(thumbData), int64(len(thumbData)), "image/jpeg"); err != nil {
        return failJob(ctx, conn, job, err)
    }

    tx, err := conn.Begin(ctx)
    if err != nil {
        return failJob(ctx, conn, job, err)
    }
    defer tx.Rollback(ctx)

    _, err = tx.Exec(ctx, `
        UPDATE video
        SET status='ready', compressed_key=$1, thumb_key=$2, duration_sec=$3, size_bytes=$4, updated_at=now()
        WHERE id=$5
    `, compressedKey, thumbKey, int(duration), size, job.ID)
    if err != nil {
        return false, fmt.Errorf("mark ready: %w", err)
    }

    if job.MovementID.Valid {
        // A custom cover (thumbnails/...) wins; only worker-generated frames are refreshed.
        _, err = tx.Exec(ctx, `
            UPDATE movement
            SET video_url=$1,
                thumbnail=CASE WHEN thumbnail LIKE 'thumbnails/%' THEN thumbnail ELSE $2 END
            WHERE id=$3
        `, compressedKey, thumbKey, job.MovementID.String)
        if err != nil {
            return false, fmt.Errorf("update movement: %w", err)
        }
    }

    if err := storage.Remove(ctx, storage.BucketOriginal(), job.OriginalKey); err != nil {
        slog.Warn("delete original failed", "videoId", job.ID, "key", job.OriginalKey, "err", err)
    }

    if err := tx.Commit(ctx); err != nil {
        return false, fmt.Errorf("commit: %w", err)
    }

    slog.Info("job ready", "videoId", job.ID, "durationSec", int(duration))
    return true, nil
}

func failJob(ctx context.Context, conn *pgx.Conn, job Job, err error) (bool, error) {
    attempts := job.Attempts + 1
    if attempts >= maxAttempts {
        _, uerr := conn.Exec(ctx, `
            UPDATE video
            SET status='failed', error=$1, attempts=$2, updated_at=now()
            WHERE id=$3
        `, err.Error(), attempts, job.ID)
        slog.Warn("job failed", "videoId", job.ID, "attempts", attempts, "err", err)
        return true, uerr
    }
    _, uerr := conn.Exec(ctx, `
        UPDATE video
        SET status='pending', attempts=$1, updated_at=now()
        WHERE id=$2
    `, attempts, job.ID)
    slog.Warn("job transient failure, retrying", "videoId", job.ID, "attempts", attempts, "err", err)
    return true, uerr
}

func isTimeout(err error) bool {
    if err == context.DeadlineExceeded {
        return true
    }
    return strings.Contains(err.Error(), "timeout")
}
