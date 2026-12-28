CREATE TABLE "source_token" (
	"blockchain" text NOT NULL,
	"address" text,
	"symbol" text NOT NULL,
	"decimals" integer NOT NULL,
	"rango_price" double precision,
	"source" "data_source" NOT NULL,
	"fetched_at" timestamp with time zone NOT NULL,
	CONSTRAINT "source_token_blockchain_address" UNIQUE NULLS NOT DISTINCT("blockchain","address")
);
--> statement-breakpoint
ALTER TABLE "stock_coverage" ADD COLUMN "listed_token_address" text;