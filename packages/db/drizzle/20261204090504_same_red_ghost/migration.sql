CREATE TABLE "plan_session_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"plan_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"completed_at" timestamp DEFAULT now() NOT NULL,
	"duration_sec" integer,
	"archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "plan_session_history_plan_idx" ON "plan_session_history" ("plan_id");--> statement-breakpoint
CREATE INDEX "plan_session_history_session_idx" ON "plan_session_history" ("session_id");--> statement-breakpoint
ALTER TABLE "plan_session_history" ADD CONSTRAINT "plan_session_history_plan_id_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plan"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "plan_session_history" ADD CONSTRAINT "plan_session_history_session_id_plan_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "plan_session"("id") ON DELETE CASCADE;