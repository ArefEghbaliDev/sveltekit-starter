CREATE TYPE "plan_ended_reason" AS ENUM('coach_removed', 'trainee_left');--> statement-breakpoint
ALTER TABLE "plan" ADD COLUMN "ended_reason" "plan_ended_reason";--> statement-breakpoint
ALTER TABLE "plan_movement" DROP COLUMN "suggested_time";