ALTER TABLE "shop_settings" ADD COLUMN "admin_language" text;--> statement-breakpoint
UPDATE "shop_settings" SET "admin_language" = "language";--> statement-breakpoint
ALTER TABLE "shop_settings" ALTER COLUMN "admin_language" SET NOT NULL;
