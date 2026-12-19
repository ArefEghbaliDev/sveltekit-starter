ALTER TABLE "trainee" ADD COLUMN "is_suspended" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "trainee" ADD COLUMN "suspension_reason" text;