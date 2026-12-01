
USE hvac;

ALTER TABLE sale_lines
ADD COLUMN pricing_unit VARCHAR(30)
NOT NULL DEFAULT 'pcs'
AFTER quantity,

ADD COLUMN rate_per_unit DECIMAL(12,2)
NOT NULL DEFAULT 0.00
AFTER pricing_unit,

ADD COLUMN width_inch DECIMAL(10,2)
NULL
AFTER rate_per_unit,

ADD COLUMN height_inch DECIMAL(10,2)
NULL
AFTER width_inch,

ADD COLUMN area_sq_inch DECIMAL(12,2)
NULL
AFTER height_inch;
