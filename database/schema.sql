-- Loan and EMI Manager: database schema (MySQL 8)
-- Each microservice owns its own database. loan_db stores only a user_id value,
-- with no foreign key into auth_db (no cross-service table access).
--
-- Run:  mysql -u root -p < database/schema.sql
-- (or open this file in MySQL Workbench and run it)
--
-- WARNING: this script DROPS and recreates auth_db and loan_db, so it also resets any data
-- you added while testing. That is intended for a clean local setup. Never run it against
-- a database you want to keep.

DROP DATABASE IF EXISTS auth_db;
DROP DATABASE IF EXISTS loan_db;
CREATE DATABASE auth_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE loan_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ---------------------------------------------------------------
-- auth_db (owned by auth-service)
-- ---------------------------------------------------------------
USE auth_db;

CREATE TABLE users (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    username      VARCHAR(30)  NOT NULL,
    full_name     VARCHAR(100) NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    role          VARCHAR(10)  NOT NULL DEFAULT 'CUSTOMER',
    created_at    DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT uq_users_username UNIQUE (username),
    CONSTRAINT chk_users_role CHECK (role IN ('CUSTOMER', 'ADMIN'))
) ENGINE = InnoDB;

-- ---------------------------------------------------------------
-- loan_db (owned by loan-service)
-- ---------------------------------------------------------------
USE loan_db;

-- Lender catalogue. Loans keep the lender name as a snapshot (no foreign key), so editing or
-- deleting a catalogue entry never rewrites loan history.
CREATE TABLE banks (
    id         BIGINT        NOT NULL AUTO_INCREMENT,
    name       VARCHAR(100)  NOT NULL,
    short_code VARCHAR(10)   NOT NULL,
    bank_type  VARCHAR(10)   NOT NULL,
    base_rate  DECIMAL(5,2)  NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_banks_name UNIQUE (name),
    CONSTRAINT chk_banks_type CHECK (bank_type IN ('PUBLIC', 'PRIVATE', 'NBFC', 'COOP')),
    CONSTRAINT chk_banks_rate CHECK (base_rate >= 0)
) ENGINE = InnoDB;

CREATE TABLE loans (
    id                   BIGINT        NOT NULL AUTO_INCREMENT,
    user_id              BIGINT        NOT NULL,
    lender_name          VARCHAR(100)  NOT NULL,
    loan_type            VARCHAR(20)   NOT NULL,
    principal            DECIMAL(15,2) NOT NULL,
    annual_interest_rate DECIMAL(5,2)  NOT NULL,
    tenure_months        INT           NOT NULL,
    start_date           DATE          NOT NULL,
    emi_amount           DECIMAL(15,2) NOT NULL,
    status               VARCHAR(10)   NOT NULL DEFAULT 'ACTIVE',
    created_at           DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT chk_loans_principal CHECK (principal > 0),
    CONSTRAINT chk_loans_rate      CHECK (annual_interest_rate >= 0),
    CONSTRAINT chk_loans_tenure    CHECK (tenure_months > 0),
    CONSTRAINT chk_loans_type      CHECK (loan_type IN ('PERSONAL', 'HOME', 'CAR', 'EDUCATION', 'OTHER')),
    CONSTRAINT chk_loans_status    CHECK (status IN ('ACTIVE', 'CLOSED')),
    INDEX idx_loans_user (user_id),
    INDEX idx_loans_user_status (user_id, status)
) ENGINE = InnoDB;

CREATE TABLE installments (
    id                  BIGINT        NOT NULL AUTO_INCREMENT,
    loan_id             BIGINT        NOT NULL,
    installment_no      INT           NOT NULL,
    due_date            DATE          NOT NULL,
    emi_amount          DECIMAL(15,2) NOT NULL,
    principal_component DECIMAL(15,2) NOT NULL,
    interest_component  DECIMAL(15,2) NOT NULL,
    balance_after       DECIMAL(15,2) NOT NULL,
    status              VARCHAR(10)   NOT NULL DEFAULT 'PENDING',
    paid_date           DATE          NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_installments_loan FOREIGN KEY (loan_id) REFERENCES loans (id) ON DELETE CASCADE,
    CONSTRAINT uq_installments_loan_no UNIQUE (loan_id, installment_no),
    CONSTRAINT chk_installments_status CHECK (status IN ('PENDING', 'PAID')),
    INDEX idx_installments_status_due (status, due_date)
) ENGINE = InnoDB;
