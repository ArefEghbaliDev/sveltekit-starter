ALTER TABLE "plan" ADD COLUMN "duration" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "plan_session" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "trainee" ALTER COLUMN "experience" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "trainee_experience";--> statement-breakpoint
CREATE TYPE "trainee_experience" AS ENUM('beginner', 'intermediate', 'professional');--> statement-breakpoint
ALTER TABLE "trainee" ALTER COLUMN "experience" SET DATA TYPE "trainee_experience" USING "experience"::"trainee_experience";--> statement-breakpoint
ALTER TABLE "plan_session" DROP COLUMN "week_number";