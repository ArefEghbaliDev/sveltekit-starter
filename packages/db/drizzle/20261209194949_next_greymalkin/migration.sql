ALTER TABLE "plan_movement" ADD COLUMN "suggested_time" integer;--> statement-breakpoint
ALTER TABLE "plan_movement" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "plan_movement" DROP COLUMN "suggested_weight";