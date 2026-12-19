CREATE TABLE "public_video" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" text NOT NULL,
	"video_key" text NOT NULL UNIQUE,
	"thumb_key" text NOT NULL,
	"duration_sec" integer
);
