ALTER TABLE "transactions" ADD COLUMN "position" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
-- Imported rows got UUIDv7 ids in file order; rank them the way chronoPositions does for new imports.
UPDATE "transactions" AS t SET "position" = CASE WHEN r.newest_first THEN r.n - r.rn ELSE r.rn - 1 END
FROM (
  SELECT "id", row_number() OVER w AS rn, count(*) OVER w AS n,
    first_value("booked_on") OVER w > last_value("booked_on") OVER w AS newest_first
  FROM "transactions" WHERE "import_id" IS NOT NULL
  WINDOW w AS (PARTITION BY "import_id" ORDER BY "id" ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)
) AS r
WHERE t."id" = r."id";
