-- Run this migration once against the same database used by Next.js.
-- It stores item dimensions and the calculated area for square-inch pricing.

ALTER TABLE items
  ADD COLUMN width_inch DECIMAL(10,2) NULL AFTER unit,
  ADD COLUMN height_inch DECIMAL(10,2) NULL AFTER width_inch,
  ADD COLUMN area_sq_inch DECIMAL(12,2) NULL AFTER height_inch;
