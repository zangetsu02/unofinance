-- One-day imports are now read as newest first (chronoPositions); re-rank the ones 0006 kept in file order.
UPDATE "transactions" AS t SET "position" = r.n - r.rn
FROM (
  SELECT "id", row_number() OVER w AS rn, count(*) OVER w AS n,
    first_value("booked_on") OVER w = last_value("booked_on") OVER w AS one_day
  FROM "transactions" WHERE "import_id" IS NOT NULL
  WINDOW w AS (PARTITION BY "import_id" ORDER BY "id" ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)
) AS r
WHERE t."id" = r."id" AND r.one_day;
