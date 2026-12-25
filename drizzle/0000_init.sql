CREATE TYPE "public"."chain_status" AS ENUM('enabled', 'disabled', 'unsupported');--> statement-breakpoint
CREATE TYPE "public"."data_source" AS ENUM('rango', 'xstocks', 'bstocks');--> statement-breakpoint
CREATE TYPE "public"."run_kind" AS ENUM('coverage');--> statement-breakpoint
CREATE TYPE "public"."stock_issuer" AS ENUM('xstocks', 'bstocks');--> statement-breakpoint
CREATE TABLE "run" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" "run_kind" NOT NULL,
	"scheduled_at" timestamp with time zone NOT NULL,
	"executed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "run_kind_scheduled_at" UNIQUE("kind","scheduled_at")
);
--> statement-breakpoint
CREATE TABLE "stock_coverage" (
	"coverage_run_id" text NOT NULL,
	"stock_issuer" "stock_issuer" NOT NULL,
	"asset_id" text NOT NULL,
	"issuer_symbol" text NOT NULL,
	"issuer_network" text NOT NULL,
	"blockchain" text,
	"address" text NOT NULL,
	"is_listed" boolean NOT NULL,
	"chain_status" "chain_status" NOT NULL,
	"rango_price" double precision,
	"rango_symbol" text,
	"rango_decimals" integer,
	"rango_logo" text,
	"source" "data_source" NOT NULL,
	"fetched_at" timestamp with time zone NOT NULL,
	CONSTRAINT "stock_coverage_run_token" UNIQUE NULLS NOT DISTINCT("coverage_run_id","stock_issuer","asset_id","blockchain","issuer_network","address")
);
--> statement-breakpoint
ALTER TABLE "stock_coverage" ADD CONSTRAINT "stock_coverage_coverage_run_id_run_id_fk" FOREIGN KEY ("coverage_run_id") REFERENCES "public"."run"("id") ON DELETE no action ON UPDATE no action;