package main

import (
    "context"
    "log/slog"
    "os"
    "os/signal"
    "syscall"

    worker "media-worker/internal"
)

func main() {
    slog.Info("media-worker starting")
    ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
    defer stop()

    if err := worker.Run(ctx); err != nil {
        slog.Error("media-worker stopped with error", "err", err)
        os.Exit(1)
    }
    slog.Info("media-worker stopped")
}
