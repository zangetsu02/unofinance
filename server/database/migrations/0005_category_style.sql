ALTER TABLE "categories" ADD COLUMN "color" text DEFAULT 'slate' NOT NULL;--> statement-breakpoint
ALTER TABLE "categories" ADD COLUMN "icon" text DEFAULT 'tag' NOT NULL;--> statement-breakpoint
-- Existing categories with a default name get its colour and icon; children take their parent's colour.
UPDATE "categories" SET "color" = 'indigo', "icon" = 'house' WHERE "parent_id" IS NULL AND "name" IN ('Casa', 'Home');--> statement-breakpoint
UPDATE "categories" SET "icon" = 'key-round' WHERE "parent_id" IS NOT NULL AND "name" IN ('Affitto o mutuo', 'Rent or mortgage');--> statement-breakpoint
UPDATE "categories" SET "icon" = 'zap' WHERE "parent_id" IS NOT NULL AND "name" IN ('Bollette', 'Utilities');--> statement-breakpoint
UPDATE "categories" SET "icon" = 'wrench' WHERE "parent_id" IS NOT NULL AND "name" IN ('Manutenzione', 'Maintenance');--> statement-breakpoint
UPDATE "categories" SET "color" = 'orange', "icon" = 'shopping-cart' WHERE "parent_id" IS NULL AND "name" IN ('Spesa', 'Groceries');--> statement-breakpoint
UPDATE "categories" SET "color" = 'cyan', "icon" = 'car' WHERE "parent_id" IS NULL AND "name" IN ('Trasporti', 'Transport');--> statement-breakpoint
UPDATE "categories" SET "icon" = 'fuel' WHERE "parent_id" IS NOT NULL AND "name" IN ('Carburante', 'Fuel');--> statement-breakpoint
UPDATE "categories" SET "icon" = 'bus' WHERE "parent_id" IS NOT NULL AND "name" IN ('Mezzi pubblici', 'Public transport');--> statement-breakpoint
UPDATE "categories" SET "icon" = 'car' WHERE "parent_id" IS NOT NULL AND "name" IN ('Auto', 'Car');--> statement-breakpoint
UPDATE "categories" SET "color" = 'coral', "icon" = 'utensils' WHERE "parent_id" IS NULL AND "name" IN ('Ristoranti e bar', 'Restaurants and bars');--> statement-breakpoint
UPDATE "categories" SET "color" = 'teal', "icon" = 'heart-pulse' WHERE "parent_id" IS NULL AND "name" IN ('Salute', 'Health');--> statement-breakpoint
UPDATE "categories" SET "color" = 'pink', "icon" = 'sparkles' WHERE "parent_id" IS NULL AND "name" IN ('Svago', 'Leisure');--> statement-breakpoint
UPDATE "categories" SET "icon" = 'repeat' WHERE "parent_id" IS NOT NULL AND "name" IN ('Abbonamenti', 'Subscriptions');--> statement-breakpoint
UPDATE "categories" SET "icon" = 'plane' WHERE "parent_id" IS NOT NULL AND "name" IN ('Viaggi', 'Travel');--> statement-breakpoint
UPDATE "categories" SET "color" = 'amber', "icon" = 'shopping-bag' WHERE "parent_id" IS NULL AND "name" IN ('Shopping', 'Shopping');--> statement-breakpoint
UPDATE "categories" SET "color" = 'brown', "icon" = 'landmark' WHERE "parent_id" IS NULL AND "name" IN ('Tasse e commissioni', 'Taxes and fees');--> statement-breakpoint
UPDATE "categories" SET "color" = 'slate', "icon" = 'tag' WHERE "parent_id" IS NULL AND "name" IN ('Altro', 'Other');--> statement-breakpoint
UPDATE "categories" SET "color" = 'green', "icon" = 'banknote' WHERE "parent_id" IS NULL AND "name" IN ('Stipendio', 'Salary');--> statement-breakpoint
UPDATE "categories" SET "color" = 'lime', "icon" = 'briefcase' WHERE "parent_id" IS NULL AND "name" IN ('Freelance', 'Freelance');--> statement-breakpoint
UPDATE "categories" SET "color" = 'blue', "icon" = 'coins' WHERE "parent_id" IS NULL AND "name" IN ('Altre entrate', 'Other income');--> statement-breakpoint
UPDATE "categories" AS c SET "color" = p."color" FROM "categories" AS p WHERE c."parent_id" = p."id";
