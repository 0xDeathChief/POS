USE hvac;

ALTER TABLE sales
ADD COLUMN recipient_company VARCHAR(255) NULL,
ADD COLUMN recipient_address TEXT NULL,
ADD COLUMN site_name VARCHAR(255) NULL,
ADD COLUMN invoice_subject VARCHAR(500) NULL;