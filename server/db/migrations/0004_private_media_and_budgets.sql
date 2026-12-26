CREATE TABLE "request_budget" (
	"key" text PRIMARY KEY NOT NULL,
	"minute" integer NOT NULL,
	"used" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "photo" ADD COLUMN "sha256" text;--> statement-breakpoint
CREATE INDEX "request_budget_minute" ON "request_budget" USING btree ("minute");