# PocketProfit — Database Setup

## Prerequisites

- PostgreSQL 14 or higher installed and running
- `psql` command-line tool available

## 1. Create the Database

```bash
createdb pocketprofit_db
```

Or via `psql`:

```sql
CREATE DATABASE pocketprofit_db;
```

## 2. Run the Schema

```bash
psql -d pocketprofit_db -f database/schema.sql
```

This creates all tables, indexes, and triggers.

## 3. (Optional) Load Seed Data

```bash
psql -d pocketprofit_db -f database/seed.sql
```

Inserts sample users for development. All seed user passwords are `Test@1234`.

## 4. Environment Variable

Set the `DATABASE_URL` in your backend `.env` file:

```
DATABASE_URL=postgresql://your_user:your_password@localhost:5432/pocketprofit_db
```

## 5. Verify Setup

```bash
psql -d pocketprofit_db -c "\dt"
```

You should see:

| Table                  |
|------------------------|
| users                  |
| password_reset_tokens  |
| refresh_tokens         |
| login_audit_log        |
