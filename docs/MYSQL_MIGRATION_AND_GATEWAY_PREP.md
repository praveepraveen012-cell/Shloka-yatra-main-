# Shloka Yatra 2027 — MySQL Migration & Payment Gateway Preparation

## Part A: SQLite to MySQL Migration Plan (Status: Prepared, Pending MySQL Server)

> **Current Status:** `mysql` / `mysqld` is not installed in the local development environment, and no AWS RDS MySQL instance has been provisioned yet. Therefore, the MySQL schema (`prisma/schema.mysql.prisma`) has been generated and validated with `prisma validate`, and the controlled migration script is ready, while `prisma/schema.prisma` remains on `sqlite` for local development/testing until MySQL is provisioned.

### Key Schema Adjustments in `prisma/schema.mysql.prisma`
1. `datasource db` switched to `provider = "mysql"` using `env("DATABASE_URL")`.
2. Long text / JSON / markdown / signature `String` columns annotated with `@db.Text` to prevent MySQL `VARCHAR(191)` truncation errors.
3. `gstPercentage` (`Decimal @db.Decimal(5, 2)`) and `cancellationChargeRate` (`Decimal @db.Decimal(5, 4)`) switched from `Float` to fixed-point `Decimal` for exact financial arithmetic.
4. All UUID primary keys, foreign keys, cascades, unique constraints, and `SecurityThrottle` table preserved.

### Safe Migration Procedure
1. **Back up SQLite & Documents:**
   ```bash
   cd server
   npm run backup
   ```
2. **Provision MySQL (Local Docker/MySQL 8.0 or AWS RDS MySQL 8.0 in `ap-south-1`):**
   Create database `shloka_yatra` with `utf8mb4_unicode_ci` collation and a least-privilege application DB user.
3. **Generate & Apply Initial Reviewed Migration:**
   ```bash
   npx --prefix server prisma migrate dev --name init_mysql --schema=prisma/schema.mysql.prisma
   # In staging/production:
   npx --prefix server prisma migrate deploy --schema=prisma/schema.mysql.prisma
   ```
4. **Controlled Data Migration (Preserving PKs & FKs):**
   ```bash
   SOURCE_DATABASE_URL="file:../prisma/dev.db" \
   TARGET_DATABASE_URL="mysql://<USER>:<PASS>@<HOST>:3306/shloka_yatra" \
   node server/src/scripts/migrate_sqlite_to_mysql.js
   ```
5. **Post-Migration Verification:**
   - Verify row counts across all 25 models.
   - Test booking creation, member registration, admin login, document upload/download, and `SecurityThrottle` lockout.
6. **Rollback:** Restore from the pre-migration backup (`npm run restore`) and switch `DATABASE_URL` back to the pre-migration snapshot if validation fails.

---

## Part B: Payment Gateway Integration Preparation

### Implemented Provider-Independent Architecture
[server/src/services/paymentGateway.service.js](../server/src/services/paymentGateway.service.js) + [server/src/routes/payment.routes.js](../server/src/routes/payment.routes.js):
- **Server-Side Amount Calculation:** Payable amounts (`REGISTRATION`, `FIRST_INSTALLMENT`, `FINAL_BALANCE`, `FULL`) are always calculated from `booking.totalAmount` and verified `SUCCESS` payments.
- **Server-Side Order Ledger & Idempotency:** `/api/payments/create-order` persists a `PENDING` `Payment` row (`idempotencyKey` supported).
- **Terminal State Enforcement:** Rejects transitions from `FAILED` or `CANCELLED` orders to `SUCCESS`, and rejects payments for `CANCELLED` bookings.
- **Local Mock Provider (`MOCK_TEST_GATEWAY`):** Strictly gated to `NODE_ENV !== 'production'`. Transactions are prefixed `TEST_ORD_` / `TEST-REC-2027-` and labeled `isMockTest: true` so they can never be mistaken for genuine gateway payments.
- **Fail-Closed Production Guard:** `UnconfiguredGatewayProvider` rejects `/create-order`, `/verify`, and `/webhook` with HTTP `503`/`403` until a real gateway adapter is configured.

### Information Required From Client Before Live Gateway Integration
1. **Payment Gateway Provider Name** (e.g., Razorpay, Cashfree, PayU, Stripe).
2. **Sandbox & Production API Credentials** (Key ID / Merchant ID, API Secret).
3. **Webhook Secret** and **Webhook Signature Specification** (header name, HMAC algorithm, raw body format, subscribed events).
4. **Official API Documentation** (order creation, server-side payment status fetch, signature verification, and refund API endpoints).
5. **Callback / Redirect URLs** for success, failure, and cancellation.
