package worker

import (
    "context"
    "fmt"
    "io"
    "os"

    "github.com/minio/minio-go/v7"
    "github.com/minio/minio-go/v7/pkg/credentials"
)

type Storage struct {
    client   *minio.Client
    bucket   string
    bucketHR string
}

func NewStorage(endpoint, accessKey, secretKey, region string, useSSL bool, bucketOriginal, bucketReady string) (*Storage, error) {
    client, err := minio.New(endpoint, &minio.Options{
        Creds:        credentials.NewStaticV4(accessKey, secretKey, ""),
        Secure:       useSSL,
        Region:       region,
        BucketLookup: minio.BucketLookupPath,
    })
    if err != nil {
        return nil, fmt.Errorf("s3 client: %w", err)
    }
    return &Storage{client: client, bucket: bucketOriginal, bucketHR: bucketReady}, nil
}

// Download fetches an object and writes it to a local temp file, returning the path.
func (s *Storage) Download(ctx context.Context, bucket, key string) (string, int64, error) {
    obj, err := s.client.GetObject(ctx, bucket, key, minio.GetObjectOptions{})
    if err != nil {
        return "", 0, fmt.Errorf("get object %s: %w", key, err)
    }
    defer obj.Close()

    stat, err := obj.Stat()
    if err != nil {
        return "", 0, fmt.Errorf("stat object %s: %w", key, err)
    }

    f, err := os.CreateTemp("", "media-worker-*")
    if err != nil {
        return "", 0, fmt.Errorf("create temp: %w", err)
    }
    defer f.Close()

    if _, err := io.Copy(f, obj); err != nil {
        os.Remove(f.Name())
        return "", 0, fmt.Errorf("copy object to temp: %w", err)
    }
    if err := f.Sync(); err != nil {
        os.Remove(f.Name())
        return "", 0, fmt.Errorf("sync temp: %w", err)
    }
    return f.Name(), stat.Size, nil
}

// Upload puts reader content into bucket under key with the given content type.
func (s *Storage) Upload(ctx context.Context, bucket, key string, reader io.Reader, size int64, contentType string) error {
    _, err := s.client.PutObject(ctx, bucket, key, reader, size, minio.PutObjectOptions{ContentType: contentType})
    if err != nil {
        return fmt.Errorf("put object %s: %w", key, err)
    }
    return nil
}

// Remove deletes an object (best effort errors are surfaced).
func (s *Storage) Remove(ctx context.Context, bucket, key string) error {
    if err := s.client.RemoveObject(ctx, bucket, key, minio.RemoveObjectOptions{}); err != nil {
        return fmt.Errorf("remove object %s: %w", key, err)
    }
    return nil
}

func (s *Storage) BucketOriginal() string { return s.bucket }
func (s *Storage) BucketReady() string   { return s.bucketHR }
