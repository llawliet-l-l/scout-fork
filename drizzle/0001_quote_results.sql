CREATE TYPE "public"."quote_outcome" AS ENUM('route', 'no_route', 'quote_error');--> statement-breakpoint
ALTER TYPE "public"."run_kind" ADD VALUE 'quotes';--> statement-breakpoint
CREATE TABLE "quote_result" (
	"quotes_run_id" text NOT NULL,
	"source_blockchain" text NOT NULL,
	"source_address" text,
	"destination_blockchain" text NOT NULL,
	"destination_address" text NOT NULL,
	"outcome" "quote_outcome" NOT NULL,
	"fetched_at" timestamp with time zone NOT NULL,
	"latency_ms" integer NOT NULL,
	"step_count" integer,
	"protocol_fee_usd" double precision,
	"rango_fee_usd" double precision,
	CONSTRAINT "quote_result_run_test_case" UNIQUE NULLS NOT DISTINCT("quotes_run_id","source_blockchain","source_address","destination_blockchain","destination_address")
);
--> statement-breakpoint
CREATE TABLE "quotes_run" (
	"id" text PRIMARY KEY NOT NULL,
	"coverage_run_id" text NOT NULL,
	"test_case_count" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "quote_result" ADD CONSTRAINT "quote_result_quotes_run_id_quotes_run_id_fk" FOREIGN KEY ("quotes_run_id") REFERENCES "public"."quotes_run"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotes_run" ADD CONSTRAINT "quotes_run_id_run_id_fk" FOREIGN KEY ("id") REFERENCES "public"."run"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotes_run" ADD CONSTRAINT "quotes_run_coverage_run_id_run_id_fk" FOREIGN KEY ("coverage_run_id") REFERENCES "public"."run"("id") ON DELETE no action ON UPDATE no action;