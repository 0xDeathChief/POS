# AirDesk POS

A desktop point-of-sale and business management application for an HVAC
business. The application is built with **Next.js**, **React**,
**TypeScript**, **Electron**, and **MySQL**. It uses raw, parameterized
MySQL queries through `mysql2`; it does **not** use an ORM.

> **Documentation accuracy note**
>
> This README is reconstructed from the project details available in the
> AirDesk POS development conversations. It documents confirmed tables,
> columns, routes, calculations, and commands where those details were
> available. The complete `database/schema.sql` was not available during
> this reconstruction, so this document does not invent full column
> definitions for every table. Use the live database or the schema file
> as the authority for fields not explicitly documented here.

------------------------------------------------------------------------

## 1. Project overview

**Project name:** AirDesk POS\
**Package name:** `hvac-pos`\
**Application ID:** `com.airdesk.pos`\
**Version shown in package metadata:** `0.1.0`\
**Database:** MySQL schema `hvac`\
**Desktop runtime:** Electron\
**Web application framework:** Next.js App Router

The project combines a web application and a Windows desktop shell.
Electron launches the Next.js standalone server locally and opens the
application in a desktop window.

### Main goals

-   Record product and service sales through the POS.
-   Manage customers and inventory.
-   Calculate sales using different pricing units, including square
    inches.
-   Deduct stock for product sales while avoiding stock deduction for
    services.
-   Create and print invoices.
-   Manage invoice templates and letterhead/background images.
-   Manage service jobs, employees, projects, purchases, materials,
    expenses, and related business records.
-   Package the application as a Windows installer.

## 2. Technology stack

  Area               Technology
  ------------------ -------------------------------------
  UI framework       Next.js 16.4.6
  Front end          React 19.1.1
  Language           TypeScript
  Desktop wrapper    Electron 45.6.0
  Database           MySQL
  MySQL driver       `mysql2`
  Notifications      `react-hot-toast`, `react-toastify`
  Rich text editor   Tiptap
  Icons              `lucide-react`
  CSS                Tailwind CSS 4
  Packaging          `electron-builder` 26.18.0
  Installer target   Windows NSIS, x64

### Important development constraint

Database access uses raw MySQL queries. Do not introduce Prisma,
Sequelize, Drizzle, or another ORM unless the project architecture is
deliberately changed.

Use placeholders (`?`) for user-supplied values. Do not build SQL by
concatenating user input.

## 3. Main application areas

The known application pages and modules include:

  -----------------------------------------------------------------------
  Route / area                        Purpose
  ----------------------------------- -----------------------------------
  `/`                                 Dashboard

  `/pos`                              Point of sale

  `/inventory`                        Product and service item management

  `/customers`                        Customer management

  `/invoices`                         Invoice listing

  `/invoices/print`                   Invoice display and printing

  `/settings/invoice-template`        Invoice template and letterhead
                                      settings

  Service Jobs                        HVAC service-job management

  Employees / attendance / salary     Employee-related management

  Projects                            Project tracking and related
                                      records

  Materials / purchases / production  Material and production records

  Expenses                            Business expenses
  -----------------------------------------------------------------------

Some modules have database tables confirmed below, but their complete UI
and API behavior is not fully represented in the available project
history. Check the source code before assuming every listed table has a
completed screen.

## 4. Project structure

The following is a functional map of known paths. It is not intended to
be an exhaustive file listing.

``` text
hvac-pos/
├── database/
│   └── schema.sql
├── electron/
│   └── main.js
├── public/
│   └── ... static assets and invoice backgrounds ...
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── sales/
│   │   │   ├── invoices/
│   │   │   ├── customers/
│   │   │   ├── service-jobs/
│   │   │   └── settings/
│   │   │       ├── business/
│   │   │       └── invoice-letterhead/
│   │   ├── inventory/
│   │   ├── customers/
│   │   ├── pos/
│   │   │   ├── page.tsx
│   │   │   └── pos-client.tsx
│   │   ├── invoices/
│   │   │   └── print/
│   │   ├── settings/
│   │   │   └── invoice-template/
│   │   └── not-found.tsx
│   ├── components/
│   │   └── invoices/
│   │       └── letterhead.tsx
│   └── lib/
│       └── ... database and API helpers ...
├── package.json
├── next.config.ts
└── README.md
```

### Important files

-   `electron/main.js`: starts the local Next.js server and creates the
    Electron window.
-   `next.config.ts`: configures Next.js standalone output and server
    action allowed origins.
-   `database/schema.sql`: project database schema source, when
    maintained in sync with the live database.
-   `src/app/api/sales/route.ts`: creates POS sales and invoice line
    records.
-   `src/app/pos/pos-client.tsx`: POS client interface.
-   `src/app/not-found.tsx`: branded 404 page.
-   `src/app/settings/invoice-template/`: invoice template settings UI.
-   `src/app/api/settings/invoice-letterhead/route.ts`: upload/settings
    endpoint for invoice letterhead.
-   `src/app/api/invoice-letterhead/[filename]/route.ts`: serves
    uploaded invoice letterhead files.

## 5. Requirements

For development:

-   Windows 10 or Windows 11, 64-bit.
-   Node.js compatible with the installed Next.js and Electron versions.
-   npm.
-   MySQL Server running locally or at the configured database host.
-   A MySQL database user with permissions to create/use the `hvac`
    database and modify its tables.
-   Git or another source-control tool is recommended.

The development environment previously used:

-   Project directory: `F:\web dev\POS\hvac-pos`
-   MySQL schema: `hvac`
-   MySQL port: `3306`
-   A development machine host label was shown as `DESKTOP-O2HUUTQ`.

The actual database host/user/password must be taken from the project's
local configuration. Never publish database passwords in this README.

## 6. Install dependencies

Open PowerShell in the project directory:

``` powershell
cd "F:\web dev\POS\hvac-pos"
npm install
```

Do not upload or commit `node_modules`, `.next`, `release`, local
database dumps containing real customer data, or `.env` files to public
repositories.

## 7. MySQL database setup

### 7.1 Create the database

If the database does not exist yet:

``` sql
CREATE DATABASE IF NOT EXISTS hvac
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE hvac;
```

### 7.2 Import the project's schema

If `database/schema.sql` contains the current complete schema, import it
using the MySQL command-line client:

``` powershell
mysql -u YOUR_DB_USER -p hvac < database/schema.sql
```

Replace `YOUR_DB_USER` with the configured MySQL user. MySQL will prompt
for the password.

Alternatively, use MySQL Workbench: 1. Connect to the MySQL server. 2.
Select or create the `hvac` database. 3. Open `database/schema.sql`. 4.
Execute the script. 5. Check the tables after import.

**Important:** The exact database configuration variable names were not
recoverable from the available conversation history. Check the existing
database connection helper and local environment file rather than
creating new variable names.

### 7.3 Inspect the database

These queries are safe inspection queries and can be used to verify the
live schema.

``` sql
SHOW DATABASES;

USE hvac;

SHOW TABLES;

SELECT
    TABLE_NAME,
    TABLE_ROWS
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'hvac'
ORDER BY TABLE_NAME;
```

List the columns of a particular table:

``` sql
DESCRIBE items;
DESCRIBE sales;
DESCRIBE sale_lines;
```

Get detailed column metadata:

``` sql
SELECT
    TABLE_NAME,
    COLUMN_NAME,
    COLUMN_TYPE,
    IS_NULLABLE,
    COLUMN_DEFAULT,
    COLUMN_KEY,
    EXTRA
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = 'hvac'
ORDER BY TABLE_NAME, ORDINAL_POSITION;
```

Inspect indexes:

``` sql
SELECT
    TABLE_NAME,
    INDEX_NAME,
    COLUMN_NAME,
    NON_UNIQUE,
    SEQ_IN_INDEX
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = 'hvac'
ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX;
```

Inspect foreign-key relationships:

``` sql
SELECT
    TABLE_NAME,
    COLUMN_NAME,
    CONSTRAINT_NAME,
    REFERENCED_TABLE_NAME,
    REFERENCED_COLUMN_NAME
FROM information_schema.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = 'hvac'
  AND REFERENCED_TABLE_NAME IS NOT NULL
ORDER BY TABLE_NAME, CONSTRAINT_NAME;
```

### 7.4 Confirmed table inventory

The following 30 table names were explicitly listed from the live `hvac`
database during development:

    \# Table
  ---- ---------------------------------
     1 `app_settings`
     2 `customers`
     3 `employee_attendance`
     4 `employee_salary_bonuses`
     5 `employee_salary_report_hidden`
     6 `employee_salary_transactions`
     7 `employees`
     8 `expenses`
     9 `items`
    10 `material_purchase_items`
    11 `material_purchase_lines`
    12 `material_purchases`
    13 `material_stock_movements`
    14 `materials`
    15 `product_material_recipe_items`
    16 `product_material_recipe_lines`
    17 `product_material_recipes`
    18 `production_expenses`
    19 `production_material_usage`
    20 `production_order_materials`
    21 `production_orders`
    22 `project_activity_logs`
    23 `project_attendance`
    24 `project_documents`
    25 `project_employee_assignments`
    26 `project_expenses`
    27 `projects`
    28 `sale_lines`
    29 `sales`
    30 `service_jobs`

The names indicate the broad business areas represented by the database.
The precise columns and foreign keys for tables other than the
documented examples below must be read from the live database or
`database/schema.sql`.

## 8. Confirmed sales and inventory schema details

### 8.1 `sales`

The following columns were observed in the live table:

  Column          Meaning
  --------------- --------------------------
  `id`            Sale primary identifier
  `invoice_no`    Generated invoice number
  `customer_id`   Customer reference
  `subtotal`      Amount before discount
  `discount`      Discount amount
  `total`         Final sale amount
  `paid`          Amount received
  `status`        Payment/sale status
  `notes`         Sale notes
  `created_at`    Creation date/time

The exact SQL types, indexes, and foreign-key constraints should be
confirmed with `SHOW CREATE TABLE sales;`.

### 8.2 `sale_lines`

The following columns were observed:

  Column            Meaning
  ----------------- -----------------------------------------
  `id`              Sale-line identifier
  `sale_id`         Parent sale
  `item_id`         Item reference
  `item_name`       Item name snapshot
  `quantity`        Quantity sold
  `unit_price`      Calculated price for one sale unit
  `line_total`      Total for the line
  `pricing_unit`    Pricing unit, default observed as `pcs`
  `rate_per_unit`   Rate before dimension-based calculation
  `width_inch`      Width in inches
  `height_inch`     Height in inches
  `area_sq_inch`    Calculated area in square inches

The migration history showed these additional pricing fields:

``` sql
ALTER TABLE sale_lines
    ADD COLUMN pricing_unit VARCHAR(30) DEFAULT 'pcs',
    ADD COLUMN rate_per_unit DECIMAL(12,2) DEFAULT 0.00,
    ADD COLUMN width_inch DECIMAL(10,2) NULL,
    ADD COLUMN height_inch DECIMAL(10,2) NULL,
    ADD COLUMN area_sq_inch DECIMAL(12,2) NULL;
```

This is a historical migration example, not a script to run blindly. The
fields were already present in the database when checked; attempting to
add `unit` to `items` also returned a duplicate-column error because it
already existed. Always inspect the table before applying a migration.

### 8.3 `items`

Confirmed item-related fields include:

-   `id`
-   `name`
-   `sku`
-   `item_type` (API maps it to `itemType`)
-   `category`
-   `sell_price` (API maps it to `sellPrice`)
-   `unit`
-   `width_inch`
-   `height_inch`
-   `area_sq_inch`
-   `stock`

The `unit` column was observed as:

``` sql
unit VARCHAR(30) NOT NULL DEFAULT 'pcs'
```

Item types used by the POS are:

-   `PRODUCT`
-   `SERVICE`

The complete `items` table definition is not reproduced here because its
full DDL was not available in the conversation history.

## 9. SQL query reference

The following examples use confirmed table and column names where
possible. Run them against a development database first. The parameter
markers `?` are intended for `mysql2` prepared statements in application
code; in MySQL Workbench, replace them with test values.

### 9.1 Read items for inventory/POS

``` sql
SELECT
    id,
    name,
    sku,
    item_type,
    category,
    sell_price,
    unit,
    width_inch,
    height_inch,
    area_sq_inch,
    stock
FROM items
ORDER BY name ASC;
```

### 9.2 Search items by name or SKU

``` sql
SELECT
    id,
    name,
    sku,
    item_type,
    sell_price,
    unit,
    stock
FROM items
WHERE name LIKE ?
   OR sku LIKE ?
ORDER BY name ASC;
```

Example parameters from application code:

``` ts
const searchValue = `%${search}%`;

const [rows] = await db.execute(
  `SELECT id, name, sku, item_type, sell_price, unit, stock
   FROM items
   WHERE name LIKE ? OR sku LIKE ?
   ORDER BY name ASC`,
  [searchValue, searchValue],
);
```

### 9.3 Read customers

The `customers` table is confirmed, but its exact column names were not
included in the recovered context. Inspect it first:

``` sql
DESCRIBE customers;
SELECT * FROM customers LIMIT 20;
```

Once confirmed, use explicit column names in application queries instead
of `SELECT *`.

### 9.4 Read a sale by invoice number

``` sql
SELECT
    id,
    invoice_no,
    customer_id,
    subtotal,
    discount,
    total,
    paid,
    status,
    notes,
    created_at
FROM sales
WHERE invoice_no = ?;
```

### 9.5 Read the lines for a sale

``` sql
SELECT
    id,
    sale_id,
    item_id,
    item_name,
    quantity,
    unit_price,
    line_total,
    pricing_unit,
    rate_per_unit,
    width_inch,
    height_inch,
    area_sq_inch
FROM sale_lines
WHERE sale_id = ?
ORDER BY id ASC;
```

### 9.6 Read an invoice and its lines

``` sql
SELECT
    s.id AS sale_id,
    s.invoice_no,
    s.customer_id,
    s.subtotal,
    s.discount,
    s.total,
    s.paid,
    s.status,
    s.notes,
    s.created_at,
    sl.id AS sale_line_id,
    sl.item_id,
    sl.item_name,
    sl.quantity,
    sl.unit_price,
    sl.line_total,
    sl.pricing_unit,
    sl.rate_per_unit,
    sl.width_inch,
    sl.height_inch,
    sl.area_sq_inch
FROM sales AS s
LEFT JOIN sale_lines AS sl
    ON sl.sale_id = s.id
WHERE s.invoice_no = ?
ORDER BY sl.id ASC;
```

### 9.7 Sales totals by date

``` sql
SELECT
    DATE(created_at) AS sale_date,
    COUNT(*) AS invoice_count,
    SUM(subtotal) AS subtotal_amount,
    SUM(discount) AS discount_amount,
    SUM(total) AS total_sales,
    SUM(paid) AS total_paid,
    SUM(total - paid) AS total_due
FROM sales
WHERE created_at >= ?
  AND created_at < ?
GROUP BY DATE(created_at)
ORDER BY sale_date DESC;
```

Use a half-open date range (`>= start` and `< end`) to include the
intended dates without relying on a time value of `23:59:59`.

### 9.8 Invoice payment balance

``` sql
SELECT
    invoice_no,
    total,
    paid,
    (total - paid) AS due,
    status,
    created_at
FROM sales
WHERE total > paid
ORDER BY created_at DESC;
```

### 9.9 Product stock list

``` sql
SELECT
    id,
    name,
    sku,
    unit,
    stock
FROM items
WHERE item_type = 'PRODUCT'
ORDER BY name ASC;
```

### 9.10 Products with low stock

``` sql
SELECT
    id,
    name,
    sku,
    stock,
    unit
FROM items
WHERE item_type = 'PRODUCT'
  AND stock <= ?
ORDER BY stock ASC, name ASC;
```

Pass the low-stock threshold as a parameter. The application should use
the project's actual stock policy.

### 9.11 Inspect one sale

``` sql
SELECT *
FROM sales
WHERE invoice_no = ?;

SELECT *
FROM sale_lines
WHERE sale_id = ?;
```

### 9.12 Count records in all tables

``` sql
SELECT
    TABLE_NAME,
    TABLE_ROWS
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'hvac'
ORDER BY TABLE_NAME;
```

`TABLE_ROWS` can be an estimate for some MySQL storage engines. Use
`SELECT COUNT(*)` on a specific table when an exact count is required.

## 10. POS calculations and business rules

### 10.1 Item types

-   `PRODUCT`: a physical item. A completed sale reduces its stock.
-   `SERVICE`: a service. It does not reduce product stock.

The server must validate the item type and current stock. Do not rely
only on values sent by the browser.

### 10.2 Square-inch pricing

For items priced by square inch:

``` text
areaSqInch = widthInch × heightInch
unitPrice  = ratePerUnit × areaSqInch
lineTotal  = unitPrice × quantity
```

Example:

``` text
Width:          24 inches
Height:         24 inches
Area:           24 × 24 = 576 sq.inch
Rate:           ৳2 per sq.inch
Quantity:       1
Unit price:     ৳2 × 576 = ৳1,152
Line total:     ৳1,152 × 1 = ৳1,152
```

For a `pcs` item, the normal line calculation is:

``` text
lineTotal = unitPrice × quantity
```

The POS supports pricing units such as `pcs`, `sq.inch`, `sq.ft`, and
`pair`; dimension-based pricing is used where applicable. Confirm the
exact unit conversion rules in the current POS source before changing
them.

### 10.3 Sale totals

``` text
subtotal = sum(line totals)
total    = subtotal - discount
due      = total - paid
```

The API validates that the sale has lines and that the discount does not
exceed the subtotal. The API also calculates/validates sale values on
the server rather than trusting client-submitted totals.

### 10.4 Stock deduction

The sales API uses a database transaction and row locking for stock
validation and deduction. The intended behavior is:

1.  Begin a transaction.
2.  Read/lock the relevant item rows.
3.  Validate that each product has sufficient stock.
4.  Calculate line amounts.
5.  Insert the sale.
6.  Insert sale lines.
7.  Deduct stock for `PRODUCT` items only.
8.  Commit the transaction.
9.  Roll back if any step fails.

This protects stock from being oversold by concurrent sales. Do not move
stock updates outside the transaction.

### 10.5 Invoice number

The observed invoice-number format is generated by the API in this
general form:

``` ts
const invoiceNo = `INV-${Date.now()}-${randomDigits}`;
```

The actual implementation used a three-digit random suffix. The invoice
number is stored in `sales.invoice_no` and returned to the POS after a
successful sale.

### 10.6 Currency

The POS displays amounts in Bangladeshi taka (`৳`) and uses the `en-BD`
locale for number formatting in relevant UI code.

## 11. Sales API and application flow

### Known POS flow

1.  The POS page loads items and customers.
2.  The user selects a customer and adds products/services to the cart.
3.  The client sends the sale request to the sales API.
4.  The API validates the request and processes the sale in a MySQL
    transaction.
5.  The API returns the generated invoice number and sale information.
6.  The client navigates to the print page using the invoice number.

The known print navigation pattern is:

``` text
/invoices/print?invoiceNo=INV-...
```

### API routes identified in project conversations

  --------------------------------------------------------------------------
  API route                              Known purpose
  -------------------------------------- -----------------------------------
  `POST /api/sales`                      Create a POS sale

  `/api/invoices?invoiceNo=...`          Retrieve invoice data

  `PATCH /api/invoices`                  Save editable invoice document
                                         content

  `/api/customers`                       Customer data for POS/service jobs

  `/api/service-jobs`                    Service-job data

  `/api/settings/invoice-letterhead`     Read/update uploaded invoice
                                         letterhead setting

  `/api/settings/business`               Business profile information

  `/api/invoice-letterhead/[filename]`   Serve an uploaded letterhead image
  --------------------------------------------------------------------------

Check the route files for the exact supported HTTP methods and
request/response types before integrating another client.

## 12. Invoice and letterhead files

### 12.1 Invoice features

The invoice work includes:

-   Invoice lookup by invoice number.
-   Invoice line items and totals.
-   Discount, paid amount, and due amount.
-   Bangladeshi taka formatting.
-   Business profile information.
-   Editable invoice document HTML saved through the invoice API.
-   Print layout and invoice template settings.
-   Uploaded letterhead/background image support.

The invoice page should use the actual sale record and its `sale_lines`;
do not create a separate, disconnected source of invoice totals.

### 12.2 Uploaded letterhead storage

Uploaded letterhead images are stored outside the application
installation directory.

The Electron process creates a persistent data directory under:

``` text
%APPDATA%\AirDesk POS
```

The upload directory is:

``` text
%APPDATA%\AirDesk POS\uploads\invoice-letterheads
```

The upload API uses `AIRDESK_DATA_DIR` when available and stores files
in:

``` text
AIRDESK_DATA_DIR/uploads/invoice-letterheads
```

The setting value is stored in `app_settings` using the key:

``` text
invoice_letterhead_url
```

The stored URL pattern is:

``` text
/api/invoice-letterhead/<generated-filename>.jpg
```

Supported image extensions in the serving route are `jpg`, `png`, and
`webp`. The route validates the generated UUID-style filename and
returns the file with the corresponding image content type.

**Important:** Keep uploaded files in AppData. Do not store user uploads
inside `resources`, `.next`, or the installed application directory
because application updates/reinstalls should not erase user data.

## 13. Service jobs

The service-job feature uses:

``` text
/api/service-jobs
/api/customers
```

Known job fields include:

-   `job_no`
-   Customer
-   Service/equipment
-   Problem description
-   Address
-   Schedule
-   Technician
-   Labor cost
-   Parts cost
-   Total cost
-   Status
-   Notes
-   `created_at`

Known status values:

-   `Pending`
-   `Scheduled`
-   `In Progress`
-   `Completed`
-   `Cancelled`

The known total calculation is:

``` text
total cost = labor cost + parts cost
```

The service-job page work also included CSV export. Check the current
implementation for the exact CSV columns and filters.

## 14. Electron desktop configuration

The desktop entry point is:

``` text
electron/main.js
```

The Electron main process starts the Next.js server locally. The known
host and port are:

``` text
HOST = 127.0.0.1
PORT = 3000
```

The Electron process passes these environment values to the Next.js
process:

``` js
env: {
  ...process.env,
  ELECTRON_RUN_AS_NODE: "1",
  NODE_ENV: app.isPackaged ? "production" : "development",
  HOSTNAME: HOST,
  PORT: String(PORT),
  AIRDESK_DATA_DIR: dataDirectory,
}
```

The persistent data directory is created using:

``` js
const dataDirectory = path.join(app.getPath("appData"), "AirDesk POS");
fs.mkdirSync(dataDirectory, { recursive: true });
```

### Next.js configuration

The project uses standalone output. The known configuration also allows
local origins for server actions:

``` ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: {
    serverActions: {
      allowedOrigins: ["localhost:3000", "127.0.0.1:3000"],
    },
  },
};

export default nextConfig;
```

If the Next.js version changes, verify that the configuration option
remains supported by that version.

## 15. Run the project in development

### Web development server

``` powershell
npm run dev
```

This runs the Next.js development server.

### Electron desktop development

``` powershell
npm run desktop:dev
```

This launches Electron, which starts the local Next.js server according
to `electron/main.js`.

Use the desktop development command when testing Electron-specific
behavior such as AppData uploads and the packaged window.

## 16. Build a Windows application

The package scripts currently documented in `package.json` are:

``` json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "desktop:dev": "electron .",
    "desktop:build": "npm run build && electron-builder --win",
    "desktop:pack": "npm run build && electron-builder --dir"
  }
}
```

### 16.1 Build and test an unpacked app

``` powershell
npm run desktop:pack
```

The unpacked application is created under:

``` text
release/win-unpacked/
```

The executable is:

``` text
release/win-unpacked/AirDesk POS.exe
```

Test this application before generating the installer.

### 16.2 Build the Windows installer

After the unpacked application passes testing:

``` powershell
npm run desktop:build
```

The configured target is:

-   Windows
-   x64
-   NSIS installer
-   Installation directory can be selected by the user
-   Desktop shortcut enabled
-   Start Menu shortcut enabled
-   ASAR packaging enabled

The output directory is:

``` text
release/
```

The installer filename observed in the project was:

``` text
AirDesk POS Setup 0.1.0.exe
```

The exact filename can change when the package version or builder
configuration changes.

### 16.3 Packaged resources

The current `build` configuration includes:

-   `electron/**/*`
-   `package.json`
-   `node_modules/dotenv/**/*`
-   `.next/standalone` copied to `standalone`
-   `.next/standalone/node_modules` copied to `standalone/node_modules`
-   `.next/static` copied to `standalone/.next/static`
-   `public` copied to `standalone/public`
-   `database/schema.sql` copied to `database/schema.sql`

Environment files are excluded from the standalone resource copy.

### 16.4 Before distributing an installer

Test the installed application, not just the development server:

-   Application opens.
-   Dashboard loads.
-   Database connection works on the target machine.
-   POS creates a sale.
-   Invoice number is saved and can be searched.
-   Product stock is deducted correctly.
-   Services do not deduct product stock.
-   Invoice print page loads the correct sale.
-   Letterhead image can be uploaded, served, and previewed.
-   Uploaded files remain after closing/reopening the app.
-   Data remains after an application update/reinstall.
-   Shortcuts open the correct application.

**Database prerequisite:** The current packaging configuration includes
`database/schema.sql`, but it does not by itself prove that MySQL Server
is installed or running on another computer. The target machine must
have access to a compatible MySQL server and the correct database
configuration unless a separate database deployment process is added.

## 17. Database safety and maintenance

### Back up the database

Example using `mysqldump`:

``` powershell
mysqldump -u YOUR_DB_USER -p --databases hvac --routines --triggers > hvac-backup.sql
```

### Restore a backup

``` powershell
mysql -u YOUR_DB_USER -p < hvac-backup.sql
```

Keep backups in a protected location. A database backup can contain
customer and business information.

### Check a table definition before changing it

``` sql
SHOW CREATE TABLE items;
SHOW CREATE TABLE sales;
SHOW CREATE TABLE sale_lines;
SHOW CREATE TABLE app_settings;
```

### Check whether a column exists

``` sql
SELECT
    COLUMN_NAME,
    COLUMN_TYPE,
    COLUMN_DEFAULT
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = 'hvac'
  AND TABLE_NAME = 'items'
ORDER BY ORDINAL_POSITION;
```

Before applying `ALTER TABLE`, verify that the target column does not
already exist. A previous project change encountered a duplicate-column
error because `items.unit` was already present.

### Migration recommendations

-   Keep each schema change in a dated SQL migration file.
-   Make migrations safe to track and review.
-   Back up the database before destructive changes.
-   Do not run an `ADD COLUMN` statement repeatedly without checking the
    schema.
-   Test migrations against a copy of the database first.
-   Keep `database/schema.sql` updated with the intended current schema.

## 18. Troubleshooting notes

### 18.1 MySQL connection problems

Check:

1.  MySQL Server is running.
2.  The configured host and port are correct.
3.  The `hvac` database exists.
4.  The database username/password are correct.
5.  The user has the required database privileges.

Useful checks:

``` sql
SHOW DATABASES;
USE hvac;
SHOW TABLES;
```

### 18.2 `Table 'hvac.app_settings' doesn't exist`

The invoice template/letterhead setting code expects `app_settings`.
Confirm the table exists:

``` sql
SHOW TABLES LIKE 'app_settings';
DESCRIBE app_settings;
```

The table was subsequently reported as successfully created in the
development conversation. Use the project's actual `database/schema.sql`
or existing migration as the source of its exact structure.

### 18.3 `Unknown column 'unit'`

Inspect the table:

``` sql
SHOW COLUMNS FROM items LIKE 'unit';
```

The `unit` field was confirmed to exist in the live database with type
`VARCHAR(30)`, `NOT NULL`, and default `pcs`. Do not add it again if it
already exists.

### 18.4 Invoice number missing

Check whether a sale was actually created:

``` sql
SELECT
    id,
    invoice_no,
    customer_id,
    subtotal,
    discount,
    total,
    paid,
    status,
    created_at
FROM sales
ORDER BY id DESC
LIMIT 20;
```

If the table is empty, the print page cannot display a saved invoice.
Create a test sale through the POS and then inspect the `sales` and
`sale_lines` tables.

### 18.5 Invoice letterhead image returns 404

Check that the file exists in:

``` text
%APPDATA%\AirDesk POS\uploads\invoice-letterheads
```

Check that the serving route exists at exactly:

``` text
src/app/api/invoice-letterhead/[filename]/route.ts
```

The folder name must be `invoice-letterhead`, not `inovice-letterhead`.

After creating or moving a route file, restart the desktop development
server. Test the corresponding `/api/invoice-letterhead/<filename>` URL.

### 18.6 Next.js 404 page

The branded not-found page is:

``` text
src/app/not-found.tsx
```

It is a Server Component by default. Do not place browser event handlers
such as `onClick={() => window.history.back()}` in it unless the
interactive part is moved into a Client Component. The current
navigation uses `next/link`.

### 18.7 Electron package opens but the server does not load

Check:

-   The standalone output exists after `npm run build`.
-   `electron/main.js` points to the correct packaged standalone server
    path.
-   The packaged resources include `.next/static` and `public`.
-   The configured host and port are available.
-   The database is reachable.
-   Check the Electron/packaged app logs for the first startup error.

### 18.8 Origin/security errors on API mutations

The sales API calls the project's browser-mutation protection helper:

``` text
src/lib/api-security.ts
```

If a request returns `403 Request origin not allowed`, inspect the
request's `Origin`, `Referer`, `Host`, and forwarded-host headers and
the current helper implementation. Do not disable origin protection as a
quick fix. Test the development and packaged Electron origins
deliberately.

### 18.9 MySQL `ONLY_FULL_GROUP_BY`

Dashboard aggregation queries must group every selected non-aggregated
field or aggregate it correctly. Do not turn off MySQL's SQL mode just
to hide an invalid grouping query.

## 19. Development conventions

-   Keep database queries parameterized.
-   Keep MySQL operations on the server, not in browser components.
-   Validate request bodies at API boundaries.
-   Treat prices and stock values sent by the browser as untrusted.
-   Use transactions for operations that must succeed or fail together.
-   Lock inventory rows during stock-sensitive sales.
-   Deduct stock only for product items, not service items.
-   Preserve the invoice number and sale-line relationship.
-   Keep user-uploaded files in the persistent AppData directory.
-   Keep secrets out of source control and installer resources.
-   Test the unpacked Electron app before producing a release installer.

## 20. Useful command reference

``` powershell
# Install dependencies
npm install

# Run Next.js in development
npm run dev

# Run the Electron desktop app in development
npm run desktop:dev

# Build Next.js
npm run build

# Build an unpacked Windows app for testing
npm run desktop:pack

# Build the Windows installer
npm run desktop:build
```

## 21. Known details and items to verify

This README intentionally distinguishes confirmed facts from details
that require checking the live project.

### Confirmed from development conversations

-   Next.js 16.4.6, React 19, Electron 45, MySQL/mysql2.
-   Raw MySQL queries; no ORM.
-   `hvac` database and the 30 table names listed above.
-   The observed `sales` and `sale_lines` columns.
-   Item unit and square-inch pricing fields.
-   Product/service stock behavior.
-   Transactional sale creation and invoice number generation.
-   Invoice, service-job, business settings, and letterhead API paths
    listed above.
-   AppData location and letterhead upload directory.
-   Electron packaging scripts, Windows NSIS x64 target, and `release`
    output directory.

### Verify against the current source/database

-   Full `CREATE TABLE` statements for all 30 tables.
-   Exact columns, types, indexes, constraints, and foreign keys for
    tables not fully described above.
-   Exact MySQL environment variable names and database connection
    settings.
-   Exact request/response types for every API endpoint.
-   Complete production, material, project, employee, salary, and
    expense workflows.
-   Whether the installer includes or installs MySQL Server (the known
    builder configuration only includes the schema SQL file).
-   Whether all recent code changes have been copied into the current
    release build.

------------------------------------------------------------------------

**AirDesk POS --- Project README**

Keep this document updated whenever database migrations, API routes, POS
calculations, or Electron packaging settings change.
