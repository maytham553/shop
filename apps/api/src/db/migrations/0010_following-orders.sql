ALTER TABLE "order_history" ADD COLUMN "old_price" bigint;--> statement-breakpoint
ALTER TABLE "order_history" ADD COLUMN "new_price" bigint;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;