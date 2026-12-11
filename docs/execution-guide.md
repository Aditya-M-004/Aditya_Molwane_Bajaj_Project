# Execution guide

Exact steps to configure, build, start, verify and stop every component. Commands are shown for Windows (cmd or PowerShell); on macOS or Linux use the same commands with `/` in paths.

> **Quick alternative:** with Docker Desktop installed you can skip Steps 1 to 6 and run `docker compose up --build` instead. See [docker.md](docker.md). The steps below are the manual way.

## Ports and startup order

| Order | Component | Port |
| --- | --- | --- |
| 1 | MySQL | 3306 |
| 2 | service-registry (Eureka) | 8761 |
| 3 | auth-service | 8081 |
| 3 | loan-service | 8082 |
| 4 | api-gateway | 8080 |
| 5 | Angular app | 4200 |

Start in this order. Eureka must be up before the others register with it, and the gateway needs the two services registered before it can route to them (this takes up to about 30 seconds after they start).

## Step 1: install and verify prerequisites

| Software | Verify with |
| --- | --- |
| JDK 17 or newer | `java -version` |
| Maven 3.9+ | `mvn -version` |
| Node.js 20+ and npm | `node -v` and `npm -v` |
| Angular CLI | `ng version` (install with `npm install -g @angular/cli`) |
| MySQL Server 8 | `mysql --version` |
| Git | `git --version` |
| Postman | Used for API testing: https://www.postman.com/downloads/ |

If `mysql` is "not recognized", MySQL is either not installed or its `bin` folder is not on the PATH. You can still use **MySQL Workbench** (File > Open SQL Script > run) or call the program by full path, for example `"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe"`.

## Step 2: clone the repository

```
git clone https://github.com/Aditya-M-004/Aditya_Molwane_Bajaj_Project.git
cd Aditya_Molwane_Bajaj_Project
```

## Step 3: create the databases

```
mysql -u root -p < database/schema.sql
mysql -u root -p < database/sample-data.sql
```

Enter your MySQL root password when asked. `schema.sql` drops and recreates `auth_db` and `loan_db` with their tables (**this deletes any existing data in them**, which is what you want for a clean start). `sample-data.sql` adds 12 fictional banks and 21 fictional loans (with schedules) for the sample customers. Order matters: schema first, sample data last, and **only after auth-service has been started once** (Step 5), because the sample loans belong to the users auth-service creates.

## Step 4: configure secrets

In the project root, copy `.env.example` to `.env`:

```
copy .env.example .env
```

Open `.env` and set:

- `DB_PASSWORD` to your MySQL password (leave empty if your root user has none),
- `JWT_SECRET` to any random text of at least 32 characters.

`.env` is ignored by Git. Both services read it automatically; alternatively set the same names as operating-system environment variables.

## Step 5: build and start the backend

Open **four terminals**, all starting in the project root. Run one command per terminal and keep it running.

```
cd backend\service-registry
mvn spring-boot:run
```

Wait for "Started ServiceRegistryApplication", then:

```
cd backend\auth-service
mvn spring-boot:run
```

```
cd backend\loan-service
mvn spring-boot:run
```

```
cd backend\api-gateway
mvn spring-boot:run
```

The first run downloads dependencies and can take several minutes. To only build and run the tests: `mvn clean package` in a service folder (or `mvn test`).

> A Maven wrapper (`mvnw`) is not included. If you prefer it, run `mvn -N wrapper:wrapper` once in each service folder, then use `mvnw.cmd spring-boot:run` on Windows or `./mvnw spring-boot:run` elsewhere.

On its first start, auth-service creates nine fictional accounts when the users table is empty: `demo` / `Demo@123` (customer, id 1), `admin` / `Admin@123` (administrator, id 2) and seven more customers (ids 3 to 9, password `Demo@123`). The sample loans are linked to these ids, so start auth-service at least once, and only then run `database/sample-data.sql`.

If you already ran an older version of this project, run `database/schema.sql` again first (it recreates the databases with the new `role` column and `banks` table), then start auth-service, then run `sample-data.sql`, and log in again in the browser.

## Step 6: start the Angular application

If `frontend/angular-app` does not exist yet, create it first as described in [frontend/README.md](../frontend/README.md). Then:

```
cd frontend\angular-app
npm install
ng serve
```

Open http://localhost:4200. The app calls the gateway at `http://localhost:8080/api` (set in `src/app/core/api.config.ts`).

## Step 7: verify the application

1. Open http://localhost:8761 and confirm that `AUTH-SERVICE`, `LOAN-SERVICE` and `API-GATEWAY` are listed as registered.
2. Open http://localhost:8082/actuator/health and http://localhost:8081/actuator/health; both should show `"status":"UP"`.
3. Open http://localhost:4200, log in as `demo` / `Demo@123` and confirm the three sample loans appear. Log out and log in as `admin` / `Admin@123`: you should land on the portfolio dashboard with 21 loans.
4. Add a new loan, open it, and check that the repayment schedule is shown. Mark installment 1 as paid.
5. Refresh the browser. The loan and the paid installment must still be there (data persists in MySQL).
6. In MySQL run `SELECT * FROM loan_db.loans;` and `SELECT * FROM loan_db.installments WHERE loan_id = <id>;` to see the same records.
7. Open the browser developer tools (F12, Console and Network tabs) and the four service terminals; there should be no errors.
8. Optionally run the Postman collection (see [api documentation](api/api-documentation.md)).

## Step 8: stop the application

- Stop each Spring Boot service with **Ctrl+C** in its terminal (gateway first, then loan-service, auth-service, registry).
- Stop the Angular dev server with **Ctrl+C**.
- Stop MySQL only if you started it for this project (for example, from the Windows Services app).

## Troubleshooting

| Symptom | Likely cause and fix |
| --- | --- |
| Service fails with "Could not resolve placeholder 'JWT_SECRET'" | `.env` is missing or `JWT_SECRET` is not set. Copy `.env.example` to `.env` in the project root and fill it in. |
| `WeakKeyException` on start | `JWT_SECRET` is shorter than 32 characters. |
| "Access denied for user" or "Communications link failure" | Wrong `DB_PASSWORD`, or MySQL is not running. |
| "Unknown database 'auth_db'" | `schema.sql` was not run (Step 3). |
| Login works but loan list is empty or a CORS error appears | Angular must be served from http://localhost:4200 (the gateway only allows that origin). |
| Gateway returns 503 | The target service has not finished registering with Eureka yet; wait about 30 seconds and retry. |
| `Port 8081 was already in use` | Another program uses the port; stop it. |
| Sample loans do not show for `demo` | The demo user's id is not 1. Run `SELECT id, username FROM auth_db.users;`. The sample data expects demo = 1, admin = 2 and the customers 3 to 9; the simplest fix is to re-run `schema.sql`, start auth-service, then run `sample-data.sql`. |
| Admin pages show 403 or the customer names are missing | You are logged in as a customer, or the token predates roles. Log out and log in again as `admin`. |
| Login works but the app shows "Cannot reach the server" after the upgrade | Restart all four backend services so the gateway picks up the new `/api/banks/**` and `/api/admin/**` routes. |
