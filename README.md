# SmartSpend — Setup Guide

## 1. Install dependencies
```bash
npm install
```

## 2. Create the MySQL database
Log into MySQL and run:
```sql
CREATE DATABASE smartspend CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```
The tables (`transactions`, `settings`) are created automatically on first run.

## 3. Configure your database credentials
Set environment variables before starting (or edit the defaults directly in `server.js`):

```bash
export DB_HOST=localhost
export DB_PORT=3306
export DB_USER=root
export DB_PASS=your_password
export DB_NAME=smartspend
```

## 4. Start the server
```bash
npm start
# or with auto-reload during development:
npm run dev
```

Open → http://localhost:3000
