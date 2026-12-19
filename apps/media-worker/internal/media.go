package worker

import (
    "fmt"
    "os/exec"
    "strconv"
    "strings"
)

// ProbeDuration returns the duration in seconds of the media file using ffprobe.
func ProbeDuration(path string) (float64, error) {
    out, err := exec.Command("ffprobe", "-v", "error", "-select_streams", "v:0",
        "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", path).Output()
    if err != nil {
        return 0, fmt.Errorf("ffprobe: %w", err)
    }
    return strconv.ParseFloat(strings.TrimSpace(string(out)), 64)
}

// Transcode encodes source into an MP4 optimized for mobile playback (faststart).
func Transcode(source, output string) error {
    cmd := exec.Command("ffmpeg", "-y", "-i", source,
        "-vf", "scale='min(1280,iw)':-2",
        "-c:v", "libx264", "-crf", "23", "-preset", "medium", "-profile:v", "main", "-movflags", "+faststart",
        "-c:a", "aac", "-b:a", "96k", output)
    if out, err := cmd.CombinedOutput(); err != nil {
        return fmt.Errorf("ffmpeg transcode: %w: %s", err, string(out))
    }
    return nil
}

// Thumbnail extracts a single frame from the video as a JPEG.
func Thumbnail(video, output string) error {
    cmd := exec.Command("ffmpeg", "-y", "-ss", "0", "-i", video,
        "-vf", "scale='min(720,iw)':-2", "-frames:v", "1", output)
    if out, err := cmd.CombinedOutput(); err != nil {
        return fmt.Errorf("ffmpeg thumbnail: %w: %s", err, string(out))
    }
    return nil
}
