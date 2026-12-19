CREATE TYPE "plan_duration" AS ENUM('trial', 'one_month', 'three_months', 'one_year');--> statement-breakpoint
CREATE TYPE "plan_request_status" AS ENUM('pending', 'fulfilled');--> statement-breakpoint
CREATE TYPE "plan_type" AS ENUM('diet', 'workout');--> statement-breakpoint
CREATE TYPE "subscription_status" AS ENUM('pending', 'active', 'expired', 'cancelled');--> statement-breakpoint
CREATE TYPE "video_status" AS ENUM('pending', 'processing', 'ready', 'failed');--> statement-breakpoint
CREATE TABLE "category" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" text NOT NULL UNIQUE,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "coach" (
	"id" text PRIMARY KEY,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"province" text NOT NULL,
	"city" text NOT NULL,
	"is_onboarded" boolean DEFAULT false NOT NULL,
	"description" text
);
--> statement-breakpoint
CREATE TABLE "coach_subscription" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"coach_id" text NOT NULL,
	"plan_id" uuid NOT NULL,
	"status" "subscription_status" DEFAULT 'pending'::"subscription_status" NOT NULL,
	"starts_at" timestamp,
	"ends_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "movement" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" text NOT NULL,
	"description" text,
	"video_url" text,
	"thumbnail" text,
	"coach_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exercise_category" (
	"exercise_id" uuid,
	"category_id" uuid,
	CONSTRAINT "exercise_category_pkey" PRIMARY KEY("exercise_id","category_id")
);
--> statement-breakpoint
CREATE TABLE "plan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"coach_id" text NOT NULL,
	"trainee_id" text NOT NULL,
	"request_id" uuid,
	"title" text NOT NULL,
	"description" text,
	"type" "plan_type" NOT NULL,
	"completed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plan_meal" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"plan_id" uuid NOT NULL,
	"day_of_week" integer NOT NULL,
	"position" integer NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"calories" integer
);
--> statement-breakpoint
CREATE TABLE "plan_movement" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"session_id" uuid NOT NULL,
	"movement_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"sets" integer NOT NULL,
	"reps" integer NOT NULL,
	"suggested_weight" text,
	"status" text DEFAULT 'not_started' NOT NULL,
	"superset_group" integer,
	"started_at" timestamp,
	"completed_at" timestamp,
	"duration_sec" integer
);
--> statement-breakpoint
CREATE TABLE "plan_request" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"coach_id" text NOT NULL,
	"trainee_id" text NOT NULL,
	"type" "plan_type" NOT NULL,
	"notes" text,
	"audio_note" text,
	"images" jsonb,
	"status" "plan_request_status" DEFAULT 'pending'::"plan_request_status" NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plan_session" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"plan_id" uuid NOT NULL,
	"week_number" integer NOT NULL,
	"position" integer NOT NULL,
	"name" text NOT NULL,
	"start_date" timestamp,
	"end_date" timestamp,
	"duration_sec" integer
);
--> statement-breakpoint
CREATE TABLE "subscription_plan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"duration" "plan_duration" NOT NULL UNIQUE,
	"price" integer NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trainee" (
	"id" text PRIMARY KEY,
	"code" text NOT NULL UNIQUE,
	"coach_id" text,
	"gender" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"province" text NOT NULL,
	"city" text NOT NULL,
	"height" numeric,
	"weight" numeric,
	"is_onboarded" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "video" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"coach_id" text NOT NULL,
	"movement_id" uuid,
	"status" "video_status" DEFAULT 'pending'::"video_status" NOT NULL,
	"original_key" text NOT NULL,
	"compressed_key" text,
	"thumb_key" text,
	"duration_sec" integer,
	"size_bytes" integer,
	"error" text,
	"attempts" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL UNIQUE,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL,
	"email" text NOT NULL UNIQUE,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"phone_number" text UNIQUE,
	"phone_number_verified" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "coach_subscription_coach_idx" ON "coach_subscription" ("coach_id");--> statement-breakpoint
CREATE INDEX "coach_subscription_plan_idx" ON "coach_subscription" ("plan_id");--> statement-breakpoint
CREATE UNIQUE INDEX "coach_subscription_active_uq" ON "coach_subscription" ("coach_id") WHERE "status" = 'active';--> statement-breakpoint
CREATE INDEX "plan_trainee_created_idx" ON "plan" ("trainee_id","created_at");--> statement-breakpoint
CREATE INDEX "plan_movement_session_idx" ON "plan_movement" ("session_id");--> statement-breakpoint
CREATE INDEX "plan_session_plan_idx" ON "plan_session" ("plan_id");--> statement-breakpoint
CREATE INDEX "video_movement_idx" ON "video" ("movement_id");--> statement-breakpoint
CREATE INDEX "video_status_idx" ON "video" ("status");--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "account" ("user_id");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" ("identifier");--> statement-breakpoint
ALTER TABLE "coach" ADD CONSTRAINT "coach_id_user_id_fkey" FOREIGN KEY ("id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "coach_subscription" ADD CONSTRAINT "coach_subscription_coach_id_coach_id_fkey" FOREIGN KEY ("coach_id") REFERENCES "coach"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "coach_subscription" ADD CONSTRAINT "coach_subscription_plan_id_subscription_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "subscription_plan"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "movement" ADD CONSTRAINT "movement_coach_id_coach_id_fkey" FOREIGN KEY ("coach_id") REFERENCES "coach"("id");--> statement-breakpoint
ALTER TABLE "exercise_category" ADD CONSTRAINT "exercise_category_exercise_id_movement_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "movement"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "exercise_category" ADD CONSTRAINT "exercise_category_category_id_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "category"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "plan" ADD CONSTRAINT "plan_coach_id_coach_id_fkey" FOREIGN KEY ("coach_id") REFERENCES "coach"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "plan" ADD CONSTRAINT "plan_trainee_id_trainee_id_fkey" FOREIGN KEY ("trainee_id") REFERENCES "trainee"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "plan" ADD CONSTRAINT "plan_request_id_plan_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "plan_request"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "plan_meal" ADD CONSTRAINT "plan_meal_plan_id_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plan"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "plan_movement" ADD CONSTRAINT "plan_movement_session_id_plan_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "plan_session"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "plan_movement" ADD CONSTRAINT "plan_movement_movement_id_movement_id_fkey" FOREIGN KEY ("movement_id") REFERENCES "movement"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "plan_request" ADD CONSTRAINT "plan_request_coach_id_coach_id_fkey" FOREIGN KEY ("coach_id") REFERENCES "coach"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "plan_request" ADD CONSTRAINT "plan_request_trainee_id_trainee_id_fkey" FOREIGN KEY ("trainee_id") REFERENCES "trainee"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "plan_session" ADD CONSTRAINT "plan_session_plan_id_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plan"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "trainee" ADD CONSTRAINT "trainee_id_user_id_fkey" FOREIGN KEY ("id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "trainee" ADD CONSTRAINT "trainee_coach_id_coach_id_fkey" FOREIGN KEY ("coach_id") REFERENCES "coach"("id");--> statement-breakpoint
ALTER TABLE "video" ADD CONSTRAINT "video_coach_id_coach_id_fkey" FOREIGN KEY ("coach_id") REFERENCES "coach"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "video" ADD CONSTRAINT "video_movement_id_movement_id_fkey" FOREIGN KEY ("movement_id") REFERENCES "movement"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;