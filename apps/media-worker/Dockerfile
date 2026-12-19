# Multi-stage: build the Go worker, then run on a slim image with ffmpeg/ffprobe.
FROM golang:1.23-alpine@sha256:383395b794dffa5b53012a212365d40c8e37109a626ca30d6151c8348d380b5f AS builder
# Some networks block proxy.golang.org; allow overriding the module proxy at build time.
ARG GOPROXY=https://goproxy.cn,https://proxy.golang.org,direct
ENV GOPROXY=${GOPROXY}
WORKDIR /src
RUN apk add --no-cache gcc musl-dev
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -o /bin/media-worker .

FROM alpine:3.20@sha256:d9e853e87e55526f6b2917df91a2115c36dd7c696a35be12163d44e6e2a4b6bc AS runtime
RUN apk add --no-cache ffmpeg tini ca-certificates
WORKDIR /app
COPY --from=builder /bin/media-worker /bin/media-worker
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["/bin/media-worker"]
