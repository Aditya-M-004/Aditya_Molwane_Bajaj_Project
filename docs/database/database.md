# Database document

MySQL 8. Two databases, one per microservice. Scripts: `database/schema.sql` (structure) and `database/sample-data.sql` (fictional demo records). Hibernate does **not** create or change tables (`ddl-auto=none`).

## ER diagram

![ER diagram](er-diagram.png)

Source: `er-diagram.mmd` (Mermaid).

## Databases

| Database | Owned by | Tables |
| --- | --- | --- |
| `auth_db` | auth-service | `users` |
| `loan_db` | loan-service | `banks`, `loans`, `installments` |

## Tables

### auth_db.users

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | BIGINT | PK, auto increment | |
| username | VARCHAR(30) | NOT NULL, UNIQUE | login name |
| full_name | VARCHAR(100) | NOT NULL | |
| password_hash | VARCHAR(100) | NOT NULL | BCrypt hash, never the password |
| role | VARCHAR(10) | NOT NULL, CHECK in (CUSTOMER, ADMIN), default CUSTOMER | access level; also stored in the JWT |
| created_at | DATETIME(6) | NOT NULL, default now | |

### loan_db.banks

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | BIGINT | PK, auto increment | |
| name | VARCHAR(100) | NOT NULL, UNIQUE | fictional lender names in the sample data |
| short_code | VARCHAR(10) | NOT NULL | |
| bank_type | VARCHAR(10) | NOT NULL, CHECK in (PUBLIC, PRIVATE, NBFC, COOP) | |
| base_rate | DECIMAL(5,2) | NOT NULL, CHECK >= 0 | suggested rate when a bank is picked |

The catalogue feeds the lender dropdown. A loan copies the bank's name into `lender_name` instead of referencing the bank, so changing or deleting a bank never changes existing loans.

### loan_db.loans

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | BIGINT | PK, auto increment | |
| user_id | BIGINT | NOT NULL, indexed | owner; reference to `auth_db.users.id`, **no foreign key** (different database) |
| lender_name | VARCHAR(100) | NOT NULL | |
| loan_type | VARCHAR(20) | NOT NULL, CHECK in (PERSONAL, HOME, CAR, EDUCATION, OTHER) | |
| principal | DECIMAL(15,2) | NOT NULL, CHECK > 0 | |
| annual_interest_rate | DECIMAL(5,2) | NOT NULL, CHECK >= 0 | percent per year |
| tenure_months | INT | NOT NULL, CHECK > 0 | |
| start_date | DATE | NOT NULL | first EMI is due one month later |
| emi_amount | DECIMAL(15,2) | NOT NULL | calculated by the service |
| status | VARCHAR(10) | NOT NULL, CHECK in (ACTIVE, CLOSED) | CLOSED after the last installment is paid |
| created_at | DATETIME(6) | NOT NULL, default now | |

Indexes: `idx_loans_user (user_id)`, `idx_loans_user_status (user_id, status)`.

### loan_db.installments

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | BIGINT | PK, auto increment | |
| loan_id | BIGINT | NOT NULL, **FK to loans(id) ON DELETE CASCADE** | |
| installment_no | INT | NOT NULL, UNIQUE with loan_id | 1 to tenure_months |
| due_date | DATE | NOT NULL | |
| emi_amount | DECIMAL(15,2) | NOT NULL | the last installment absorbs rounding |
| principal_component | DECIMAL(15,2) | NOT NULL | |
| interest_component | DECIMAL(15,2) | NOT NULL | |
| balance_after | DECIMAL(15,2) | NOT NULL | principal left after this installment |
| status | VARCHAR(10) | NOT NULL, CHECK in (PENDING, PAID) | |
| paid_date | DATE | NULL | set when paid |

Indexes: `uq_installments_loan_no (loan_id, installment_no)`, `idx_installments_status_due (status, due_date)`.

## Relationships

- **loans 1 : N installments** (foreign key `installments.loan_id`). Deleting a loan deletes its installments (`ON DELETE CASCADE`).
- **banks to loans** is logical only: the bank name is copied into `loans.lender_name` when the loan is created (no foreign key).
- **users 1 : N loans** is logical only: `loans.user_id` stores the user's id, but the databases are separate, so there is no foreign key and no cross-service table access.

## Creating the database

1. `mysql -u root -p < database/schema.sql` drops and recreates both databases and all tables. **It deletes existing data**, so use it for a clean local start only.
2. Start auth-service once. When `users` is empty it creates nine fictional accounts (passwords are dummy values, stored as BCrypt hashes): 1 `demo` (customer), 2 `admin` (administrator), and customers 3 to 9 (`priya.sharma`, `rohan.mehta`, `ananya.iyer`, `vikram.singh`, `sneha.patil`, `arjun.nair`, `kavya.reddy`).
3. `mysql -u root -p < database/sample-data.sql` inserts 12 fictional banks and 21 fictional loans for the customers (users 1 and 3 to 9) with their complete schedules (about 1,440 installments). Paid counts are set relative to 10 Dec 2026, so a few loans show overdue EMIs and the numbers drift as real time passes.

The schedule rows in `sample-data.sql` were generated with the same algorithm as the Java `EmiCalculator`, so they match what the application would create.

## Useful queries

```sql
-- Portfolio by bank
SELECT lender_name, COUNT(*) AS loans, SUM(principal) AS disbursed
FROM loan_db.loans GROUP BY lender_name ORDER BY loans DESC;

-- Loans with progress
SELECT l.id, l.lender_name, l.status, l.emi_amount,
       SUM(i.status = 'PAID') AS paid, COUNT(*) AS total
FROM loan_db.loans l JOIN loan_db.installments i ON i.loan_id = l.id
GROUP BY l.id, l.lender_name, l.status, l.emi_amount;

-- Overdue installments
SELECT l.lender_name, i.installment_no, i.due_date, i.emi_amount
FROM loan_db.installments i JOIN loan_db.loans l ON l.id = i.loan_id
WHERE i.status = 'PENDING' AND i.due_date < CURDATE();
```

## Data and secrets

All sample records are fictional. No database password or real personal or financial data is stored in the repository.
