CREATE TYPE "trainee_experience" AS ENUM('beginer', 'intermediate', 'professional');--> statement-breakpoint
ALTER TYPE "plan_request_status" ADD VALUE 'rejected';--> statement-breakpoint
ALTER TABLE "trainee" ADD COLUMN "experience" "trainee_experience";--> statement-breakpoint
ALTER TABLE "trainee" ADD COLUMN "availability" text;--> statement-breakpoint
ALTER TABLE "trainee" ADD COLUMN "goal" text;