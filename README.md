# Loan and EMI Manager

A full-stack, microservices application for tracking personal loans: register and log in, add loans, see each loan's EMI and month-by-month repayment schedule, mark installments as paid, simulate a prepayment, and get reminders for EMIs that are due or overdue.

Built with **Java 17, Spring Boot 3, Spring Cloud (Eureka, Gateway), Angular, TypeScript and MySQL**.

## 1. Problem statement and objectives

People who hold several loans (personal, home, car, education) usually track due dates and balances in their head or on paper. This project gives them one place to:

- record each loan and let the system calculate the EMI and the full repayment schedule,
- track which installments are paid and how much principal is still outstanding,
- see what an extra lump-sum payment would save in interest and months,
- be reminded of overdue and upcoming EMIs.

Technical objectives: a layered Spring Boot backend, two business microservices behind an API gateway with service discovery, a relational MySQL schema with a foreign-key relationship, JWT authentication, an Angular front end, validation and consistent error handling, automated tests and clear documentation. See [docs/project-overview.md](docs/project-overview.md).

## 2. Key features and user roles

Two roles, carried inside the JWT and enforced on the server (the UI only hides what the server would refuse anyway):

| Role | Can do |
| --- | --- |
| **CUSTOMER** (anyone who registers) | Manage only their own loans: add, edit, delete, pay installments, simulate a prepayment, see reminders |
| **ADMIN** | Read-only portfolio dashboard, all customers' loans, customer list, and manage the bank catalogue. Cannot pay or edit a customer's loan |

Public registration can only create customers; the admin account is seeded.

Customer features:

- Register, log in, log out (JWT based)
- Create, view, update and delete loans
- Search loans by lender name; filter by status and type
- EMI and full repayment schedule generated and stored per loan (one loan has many installments)
- Mark installments as paid (strictly in order); the loan closes after the last one
- Prepayment simulator: months and interest saved by an extra payment
- Reminders: overdue and due-soon EMIs, plus a dashboard summary
- Bank catalogue: pick a lender from a list and the base interest rate is suggested

Admin features:

- Portfolio dashboard: customers, amount disbursed, outstanding, monthly EMI book, overdue installments, charts by loan type and by lender
- All loans with search and filters by customer, status and type; read-only loan detail
- Customer directory with each customer's loans and outstanding amount
- Bank catalogue management (add, edit, delete)

The Angular app is a modern dashboard with animated numbers, donut and balance charts (plain SVG, no chart library), progress rings, filter chips, a live EMI estimate and a prepayment slider. It follows the system light or dark theme.

## 3. Technology stack and versions

| Layer | Technology |
| --- | --- |
| Backend | Java 17+, Spring Boot 3.3.5, Spring Web, Spring Data JPA, Bean Validation, Maven |
| Microservices | Spring Cloud 2023.0.3: Eureka service registry, Spring Cloud Gateway |
| Security | BCrypt password hashing, JWT (jjwt 0.12.6) |
| Frontend | Angular (standalone components, Angular Router, reactive forms, HttpClient), TypeScript, HTML, CSS |
| Database | MySQL 8 |
| Testing | JUnit 5, Mockito, Postman |

## 4. Architecture and services

![Architecture](docs/architecture/architecture-diagram.png)

| Service | Port | Responsibility |
| --- | --- | --- |
| Angular app | 4200 | User interface |
| api-gateway | 8080 | Single entry point; routes `/api/auth/**` to auth-service and `/api/loans/**`, `/api/banks/**`, `/api/admin/**` to loan-service; CORS |
| service-registry | 8761 | Eureka: services register here and the gateway finds them |
| auth-service | 8081 | Identity: registration, login, roles, issues the JWT, admin customer list. Database `auth_db` |
| loan-service | 8082 | Loan domain: loans, schedule, EMI maths, simulator, reminders, bank catalogue, admin portfolio views. Database `loan_db` |

Each business service owns its own database; there is no cross-service table access. More detail in [docs/architecture/architecture.md](docs/architecture/architecture.md).

## 5. Prerequisites

JDK 17 or newer, Maven 3.9+, Node.js 20+ with npm, Angular CLI, MySQL Server 8, Git, and Postman (for API tests). The commands to check each one are in [docs/execution-guide.md](docs/execution-guide.md).

## 6. Database setup

```
mysql -u root -p < database/schema.sql
mysql -u root -p < database/sample-data.sql
```

`schema.sql` drops and recreates `auth_db` and `loan_db`, so it also resets any data you added while testing. Run `sample-data.sql` only after auth-service has started once (it creates the users the sample loans belong to). The sample data is fictional: 12 banks, 8 customers and 21 loans with full repayment schedules.

Details, table descriptions and the ER diagram: [docs/database/database.md](docs/database/database.md).

## 7. Configuration

Copy `.env.example` to `.env` in the project root and set `DB_PASSWORD` and `JWT_SECRET`. The `.env` file is ignored by Git. Never commit real passwords or secrets.

## 8. Backend build and run

Start in this order, each in its own terminal, from the project root:

```
cd backend/service-registry && mvn spring-boot:run
cd backend/auth-service     && mvn spring-boot:run
cd backend/loan-service     && mvn spring-boot:run
cd backend/api-gateway      && mvn spring-boot:run
```

Run the backend tests with `mvn test` inside `backend/auth-service` and `backend/loan-service`.

## 9. Frontend install and run

See [frontend/README.md](frontend/README.md) for creating the Angular project and adding the source files, then:

```
cd frontend/angular-app
npm install
ng serve
```

## 9a. Run with Docker (optional)

With Docker Desktop installed, copy `.env.example` to `.env`, set `DB_PASSWORD` and `JWT_SECRET`, then run `docker compose up --build` and open http://localhost:4200. Details and troubleshooting: [docs/docker.md](docs/docker.md).

## 10. Application URLs

| What | URL |
| --- | --- |
| Web app | http://localhost:4200 |
| API (through the gateway) | http://localhost:8080/api |
| Eureka dashboard | http://localhost:8761 |
| Health checks | http://localhost:8081/actuator/health, http://localhost:8082/actuator/health, http://localhost:8080/actuator/health |

Endpoint list and examples: [docs/api/api-documentation.md](docs/api/api-documentation.md). Postman collection: `postman/loan-emi-manager.postman_collection.json`.

## 11. Sample login (dummy account)

| Role | Username | Password |
| --- | --- | --- |
| Customer | `demo` | `Demo@123` |
| Admin | `admin` | `Admin@123` |
| Customers | `priya.sharma`, `rohan.mehta`, `ananya.iyer`, `vikram.singh`, `sneha.patil`, `arjun.nair`, `kavya.reddy` | `Demo@123` |

All created automatically by auth-service the first time it starts with an empty `users` table. These are dummy credentials for local testing only. You can also register your own customer account on the Register page.

## 12. How to run tests

- Backend unit tests: `mvn test` in `backend/auth-service` and `backend/loan-service`.
- API tests: import the Postman collection and run it with the Collection Runner (services must be running).
- Frontend and database: manual test cases in [docs/test-cases/test-cases.md](docs/test-cases/test-cases.md).

Results from the last run (10-11 Dec 2026):

| Check | Result |
| --- | --- |
| loan-service unit tests | 35 tests, 0 failures |
| auth-service unit tests | 10 tests, 0 failures |
| Postman collection (41 requests) | 59 of 59 checks passed |
| Manual test cases (70) | 40 Pass, 15 Partial, 15 Skipped; the reason for every Partial and Skipped case is written in the file |

Partial means the run confirmed the main point but not every detail of the expected result. Skipped cases are low-risk or covered by the unit tests.

## 13. Screenshots / demo

All screenshots are also listed in [docs/screenshots](docs/screenshots/README.md). Demo video link: _add here if required_.

<table>
<tr><td align="center" width="50%"><img src="docs/screenshots/02-login.png" alt="Login with demo-account buttons" width="100%"><br><sub>Login with demo-account buttons</sub></td><td align="center" width="50%"><img src="docs/screenshots/18-customer-dashboard.png" alt="Customer dashboard: KPIs, chart and reminders" width="100%"><br><sub>Customer dashboard: KPIs, chart and reminders</sub></td></tr>
<tr><td align="center" width="50%"><img src="docs/screenshots/19-add-loan-estimate.png" alt="Add loan with live EMI estimate" width="100%"><br><sub>Add loan with live EMI estimate</sub></td><td align="center" width="50%"><img src="docs/screenshots/06-loan-detail-schedule.png" alt="Loan detail with repayment schedule" width="100%"><br><sub>Loan detail with repayment schedule</sub></td></tr>
<tr><td align="center" width="50%"><img src="docs/screenshots/08-prepayment-simulator.png" alt="Prepayment simulator" width="100%"><br><sub>Prepayment simulator</sub></td><td align="center" width="50%"><img src="docs/screenshots/14-admin-dashboard.png" alt="Admin portfolio dashboard" width="100%"><br><sub>Admin portfolio dashboard</sub></td></tr>
<tr><td align="center" width="50%"><img src="docs/screenshots/15-admin-loans.png" alt="Admin: all loans with filters" width="100%"><br><sub>Admin: all loans with filters</sub></td><td align="center" width="50%"><img src="docs/screenshots/17-admin-banks.png" alt="Admin: bank catalogue" width="100%"><br><sub>Admin: bank catalogue</sub></td></tr>
<tr><td align="center" width="50%"><img src="docs/screenshots/16-admin-customers.png" alt="Admin: customers" width="100%"><br><sub>Admin: customers</sub></td><td align="center" width="50%"><img src="docs/screenshots/01-eureka-dashboard.png" alt="Eureka: registered services" width="100%"><br><sub>Eureka: registered services</sub></td></tr>
<tr><td align="center" width="50%"><img src="docs/screenshots/11-postman-run.png" alt="Postman collection run" width="100%"><br><sub>Postman collection run</sub></td><td align="center" width="50%"><img src="docs/screenshots/20-forbidden-403.png" alt="403 for a customer on an admin endpoint" width="100%"><br><sub>403 for a customer on an admin endpoint</sub></td></tr>
<tr><td align="center" width="50%"><img src="docs/screenshots/12-unit-tests-loan-service.png" alt="loan-service unit tests" width="100%"><br><sub>loan-service unit tests</sub></td><td align="center" width="50%"><img src="docs/screenshots/12-unit-tests-auth-service.png" alt="auth-service unit tests" width="100%"><br><sub>auth-service unit tests</sub></td></tr>
</table>

## 14. Known limitations and future enhancements

- The reminders list is calculated when the page loads; there is no separate notification service and no e-mail or SMS.
- The JWT is stored in the browser's local storage and there is no refresh token.
- Search and filtering of loans is done in the service layer, not in SQL (fine for a handful of loans per user).
- Frontend has documented manual test cases, but no automated Angular unit tests yet.
- Docker Compose setup ([docs/docker.md](docs/docker.md)) was run successfully on the author's Windows machine only; it is for local use, not a production deployment (no HTTPS, secrets come from a local `.env`).
- The admin role is read-only for loans by design (no editing or paying on a customer's behalf).
- Loans store the lender name as a copy, not a foreign key to the bank catalogue, so changing the catalogue never alters loan history.
- Possible next steps: notification-service with scheduled e-mail reminders, floating-rate loans, prepayment that reduces the EMI instead of the tenure, a refresh-token flow, an admin audit log.

## 15. Participants and acknowledgements

- Name(s) and responsibilities: _fill in_
- Acknowledgements: _fill in. If AI tools or templates were used to scaffold parts of this project, state that here, as the submission rules require disclosure of significant generated code._
