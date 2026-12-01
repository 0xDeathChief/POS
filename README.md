# AirDesk — HVAC POS starter

A local-first starter for an HVAC sales and service business. Built with Next.js App Router, TypeScript, **MySQL and raw SQL using `mysql2`**. There is no ORM in this project.

## Included in this first version

- Dashboard with today's sales, invoice count, active item count and low-stock count
- Recent invoice list (starts empty)
- Raw MySQL connection pool using `mysql2/promise`
- Plain SQL database setup at `database/schema.sql`
- Database tables for customers, products/services, sales, invoice lines and expenses
- Separate product/service item types, stock tracking and per-item low-stock threshold
- Local database health endpoint at `/api/health`
- Responsive dashboard UI

**Important:** This is the foundation, not a finished production POS. POS checkout, inventory and customer screens plus create-sale APIs are the next build steps. No demo transactions are silently inserted into your database.

## Requirements

- Node.js 20.9 or newer
- MySQL 8.x running locally
- npm

## 1. Create the database tables

Open MySQL Workbench, select **File → Open SQL Script**, open `database/schema.sql`, and run the full script. Or run it from a terminal:

```bash
mysql -u root -p < database/schema.sql
```

The SQL script creates the `hvac_pos` database and all required tables.

## 2. Configure the project

Copy `.env.example` to `.env` and set your local MySQL username/password.

Example:

```env
DATABASE_URL="mysql://root:your_password@localhost:3306/hvac_pos"
```

If your MySQL root account has no password:

```env
DATABASE_URL="mysql://root:@localhost:3306/hvac_pos"
```

If your password contains special URL characters (such as `@`, `#`, `/` or `:`), URL-encode the password in the connection string.

## 3. Install and start

```bash
npm install
npm run dev
```

Open http://localhost:3000

Check the database connection at http://localhost:3000/api/health

## Raw SQL example

Database queries are written directly in SQL using the shared pool from `src/lib/db.ts`. For example:

```ts
const [rows] = await db.execute(
  "SELECT id, name, sell_price FROM items WHERE active = ?",
  [1]
);
```

Use `?` placeholders for user-provided values. Do not build SQL by concatenating user input.

## Suggested build roadmap

1. **POS checkout:** search products/services, cart, quantity, discount, paid/due amount and invoice creation.
2. **Inventory:** add/edit items, SKU, cost/selling price, stock adjustments and low-stock alerts.
3. **Customers:** customer records, purchase history and outstanding balance.
4. **HVAC service jobs:** installation/repair job cards, technician assignment, equipment details, job status and service notes.
5. **Reports:** daily/monthly sales, profit estimate, expenses, due collection and stock valuation.
6. **Hardening:** authentication, roles, backups, audit trail and transaction-safe stock updates.

## Notes

- Currency display currently uses Bangladeshi Taka (৳); we can change this.
- Dashboard low-stock count respects each product's `low_stock_at` value.
- Before using this for real transactions, add authentication, server-side validation, database backups, audit logs and tested transaction-safe stock updates.
