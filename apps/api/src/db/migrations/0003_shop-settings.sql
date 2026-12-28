ALTER TABLE "shop_settings" ADD COLUMN "currency_decimals" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "shop_settings" ADD COLUMN "currency_locked" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "shop_settings" ADD COLUMN "time_zone" text NOT NULL;--> statement-breakpoint
ALTER TABLE "shop_settings" ADD COLUMN "logo" text;--> statement-breakpoint
ALTER TABLE "shop_settings" ADD COLUMN "accent" text DEFAULT 'blue' NOT NULL;--> statement-breakpoint
ALTER TABLE "shop_settings" ADD COLUMN "delivery_fee" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "shop_settings" ADD COLUMN "cancel_days" integer DEFAULT 3 NOT NULL;