CREATE TABLE "public_movement" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"number" integer NOT NULL UNIQUE,
	"name" text NOT NULL,
	"public_video_id" uuid NOT NULL UNIQUE,
	"category_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "movement" ADD COLUMN "public_movement_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "movement_coach_public_movement_uq" ON "movement" ("coach_id","public_movement_id") WHERE "public_movement_id" is not null;--> statement-breakpoint
CREATE INDEX "public_movement_category_idx" ON "public_movement" ("category_id");--> statement-breakpoint
ALTER TABLE "movement" ADD CONSTRAINT "movement_public_movement_id_public_movement_id_fkey" FOREIGN KEY ("public_movement_id") REFERENCES "public_movement"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "public_movement" ADD CONSTRAINT "public_movement_public_video_id_public_video_id_fkey" FOREIGN KEY ("public_video_id") REFERENCES "public_video"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "public_movement" ADD CONSTRAINT "public_movement_category_id_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "category"("id") ON DELETE RESTRICT;