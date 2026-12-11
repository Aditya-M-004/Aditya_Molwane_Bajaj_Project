# Architecture

## Component diagram

![Architecture diagram](architecture-diagram.png)

Source of the diagram: `architecture-diagram.mmd` (Mermaid).

## Request flow: browser to database

![Request flow](request-flow.png)

1. The Angular app sends every request to the API gateway on port 8080 and attaches the JWT in the `Authorization: Bearer` header.
2. The gateway matches the path (`/api/auth/**` or `/api/loans/**`), asks Eureka where the service is running, and forwards the request (`lb://service-name`).
3. loan-service's `JwtAuthFilter` verifies the token with the shared secret and reads the user id from it.
4. Controller, then service, then repository run the query against `loan_db`, always filtering by that user id.
5. The JSON response travels back through the gateway to the browser.

## Services and responsibilities

| Component | Port | Responsibility | Depends on |
| --- | --- | --- | --- |
| Angular app | 4200 | UI, routing, forms, calls the gateway only | api-gateway |
| api-gateway | 8080 | Single entry point, routing, CORS for `http://localhost:4200` | service-registry |
| service-registry | 8761 | Eureka server: service registration and discovery | none |
| auth-service | 8081 | Identity: register (always a CUSTOMER), login, roles, issues JWT, BCrypt hashing, admin-only customer list. Owns `auth_db` | MySQL, service-registry |
| loan-service | 8082 | Loan domain: loans, stored installment schedule, EMI maths, prepayment simulator, reminders, summary, bank catalogue, admin portfolio views. Owns `loan_db` | MySQL, service-registry |

The two business services have a real boundary: identity (who you are) is separate from the loan domain (what you owe). They do not call each other. loan-service trusts the user id inside a token it verifies itself, so it needs no runtime call to auth-service.

## What each microservice does, in plain words

- **service-registry (Eureka)** is the phone book. Every service tells it "I am here, on this address". Nobody hard-codes addresses.
- **api-gateway** is the front door. The browser only ever talks to it. It looks up the right service in the phone book and forwards the request, and it is the only place that answers CORS.
- **auth-service** answers "who are you, and what may you do?". It checks your password (BCrypt), then signs a token containing your user id and role. It knows nothing about loans.
- **loan-service** answers "what do you owe?". It verifies the token itself, takes your user id and role from it, and then works only with your loans (or all loans, if you are an admin). It knows nothing about passwords.

A request in one line: browser, gateway, (registry lookup), the right service, its own database, and back. Splitting identity from loans means each can change, scale or fail on its own, and neither can read the other's database.

## Roles and access control

| Rule | Where it is enforced |
| --- | --- |
| Public registration creates a CUSTOMER only | `AuthService.register` |
| The role is signed into the JWT | `JwtService.generateToken` (auth-service) |
| Every `/api/**` call in loan-service needs a valid token; user id and role come from it | `JwtAuthFilter` |
| `/api/admin/**` and bank create, update, delete need ADMIN (403 otherwise) | `Roles.requireAdmin` in the controllers |
| `GET /api/auth/users` needs ADMIN | `JwtService.requireAdmin` in auth-service |
| A customer only ever sees their own loans; another user's loan id is a 404 | `LoanService.find` (user id + loan id) |
| The Angular guards (`customerGuard`, `adminGuard`) only improve navigation; they are not the security | server checks above |

## Layering inside each business service

```
Controller (REST, validation)  ->  Service (business rules, transactions)
        ->  Repository (Spring Data JPA)  ->  MySQL
DTOs (records) at the API edge, JPA entities inside; one GlobalExceptionHandler per service
```

loan-service also has a pure `EmiCalculator` class (no Spring, no database) so the maths is unit tested on its own.

## Design decisions

| Decision | Reason |
| --- | --- |
| Database per service (`auth_db`, `loan_db`) | Service-owned data; no cross-service table access. `loans.user_id` is a plain reference, not a foreign key. |
| JWT verified in each service | Stateless; loan-service never trusts a user id sent by the client. Both services share `JWT_SECRET` from configuration. |
| Schedule stored as rows (installments) | Gives a real one-to-many relationship, lets users mark installments paid, and keeps history if the formula ever changes. |
| Installments paid strictly in order | Keeps "outstanding principal" simple and correct (balance after the last paid installment). |
| Terms locked after a payment | Changing amount, rate or tenure would invalidate paid history. |
| Bank catalogue without a foreign key from loans | The lender name is copied into the loan, so editing or deleting a bank never rewrites history. |
| `ddl-auto=none` | The schema comes from `database/schema.sql`, which is part of the submission. |
| No Hibernate-generated SQL for search | Loans per user are few; filtering in the service layer is simpler and avoids database-specific query problems. |
| Configuration outside source code | `.env` (untracked) or environment variables for passwords and the JWT secret; `.env.example` shows the names. |

## Ports and dependencies at a glance

`MySQL 3306` <- `auth-service 8081`, `loan-service 8082` <- `api-gateway 8080` <- `Angular 4200`; every Spring Boot app registers with `service-registry 8761`.

## CORS

Only the gateway sends CORS headers (`globalcors` in `api-gateway/src/main/resources/application.yml`), allowing the origin `http://localhost:4200`. The business services do not add CORS headers, so the browser only ever talks to the gateway. For another front-end origin, change the allowed origin in that file.
