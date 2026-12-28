CREATE SEQUENCE "public"."history_ids" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "batches" (
	"id" integer PRIMARY KEY DEFAULT nextval('history_ids') NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" integer NOT NULL,
	"code" uuid NOT NULL,
	"product_id" integer NOT NULL,
	"price" bigint NOT NULL,
	"note" text,
	CONSTRAINT "batches_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "entries" (
	"id" integer PRIMARY KEY DEFAULT nextval('history_ids') NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" integer NOT NULL,
	"batch_id" integer NOT NULL,
	"variant_id" integer NOT NULL,
	"kind" text NOT NULL,
	"quantity" integer NOT NULL,
	"order_number" integer,
	"note" text
);
--> statement-breakpoint
CREATE TABLE "wholesale_changes" (
	"id" integer PRIMARY KEY DEFAULT nextval('history_ids') NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" integer NOT NULL,
	"batch_id" integer NOT NULL,
	"old_price" bigint NOT NULL,
	"new_price" bigint NOT NULL
);
--> statement-breakpoint
DROP INDEX "price_changes_product_id_index";--> statement-breakpoint
ALTER TABLE "price_changes" ALTER COLUMN "id" DROP IDENTITY;--> statement-breakpoint
ALTER TABLE "price_changes" ALTER COLUMN "id" SET DEFAULT nextval('history_ids');--> statement-breakpoint
ALTER TABLE "batches" ADD CONSTRAINT "batches_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "batches" ADD CONSTRAINT "batches_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_batch_id_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."batches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_variant_id_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wholesale_changes" ADD CONSTRAINT "wholesale_changes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wholesale_changes" ADD CONSTRAINT "wholesale_changes_batch_id_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."batches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "batches_product_id_at_id_index" ON "batches" USING btree ("product_id","at","id");--> statement-breakpoint
CREATE INDEX "entries_variant_id_batch_id_quantity_index" ON "entries" USING btree ("variant_id","batch_id","quantity");--> statement-breakpoint
CREATE INDEX "entries_batch_id_index" ON "entries" USING btree ("batch_id");--> statement-breakpoint
CREATE INDEX "entries_order_number_index" ON "entries" USING btree ("order_number");--> statement-breakpoint
CREATE INDEX "wholesale_changes_batch_id_index" ON "wholesale_changes" USING btree ("batch_id");--> statement-breakpoint
CREATE INDEX "price_changes_product_id_id_index" ON "price_changes" USING btree ("product_id","id");