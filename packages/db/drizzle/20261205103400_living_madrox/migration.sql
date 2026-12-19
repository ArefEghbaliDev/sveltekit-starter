CREATE TYPE "coach_trainee_request_status" AS ENUM('pending', 'accepted', 'rejected');--> statement-breakpoint
CREATE TABLE "coach_trainee_request" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"coach_id" text NOT NULL,
	"trainee_id" text NOT NULL,
	"status" "coach_trainee_request_status" DEFAULT 'pending'::"coach_trainee_request_status" NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "trainee" DROP CONSTRAINT "trainee_code_key";--> statement-breakpoint
ALTER TABLE "coach" ADD COLUMN "code" text;--> statement-breakpoint
WITH "numbered" AS (
	SELECT "id", row_number() OVER (ORDER BY "id") AS "rn" FROM "coach"
)
UPDATE "coach" SET "code" = 'legacy' || lpad("numbered"."rn"::text, 6, '0')
FROM "numbered" WHERE "coach"."id" = "numbered"."id";--> statement-breakpoint
ALTER TABLE "coach" ALTER COLUMN "code" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "trainee" DROP COLUMN "code";--> statement-breakpoint
ALTER TABLE "coach" ADD CONSTRAINT "coach_code_key" UNIQUE("code");--> statement-breakpoint
CREATE INDEX "coach_trainee_request_coach_status_idx" ON "coach_trainee_request" ("coach_id","status");--> statement-breakpoint
CREATE INDEX "coach_trainee_request_trainee_idx" ON "coach_trainee_request" ("trainee_id");--> statement-breakpoint
CREATE UNIQUE INDEX "coach_trainee_request_unique_pending" ON "coach_trainee_request" ("coach_id","trainee_id") WHERE "status" = 'pending';--> statement-breakpoint
ALTER TABLE "coach_trainee_request" ADD CONSTRAINT "coach_trainee_request_coach_id_coach_id_fkey" FOREIGN KEY ("coach_id") REFERENCES "coach"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "coach_trainee_request" ADD CONSTRAINT "coach_trainee_request_trainee_id_trainee_id_fkey" FOREIGN KEY ("trainee_id") REFERENCES "trainee"("id") ON DELETE CASCADE;