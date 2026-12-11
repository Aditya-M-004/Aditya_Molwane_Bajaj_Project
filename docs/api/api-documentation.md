# API documentation

Base URL (through the gateway): `http://localhost:8080`. The Angular app and Postman use this URL only.
A ready-made collection with 25 requests (including negative cases) is in `postman/loan-emi-manager.postman_collection.json`. Import it, then run the folders in order. It stores `token` and `loanId` automatically.

## Conventions

- JSON in, JSON out. Dates are `yyyy-MM-dd`. Money values are decimals with 2 places.
- Loan endpoints need the header `Authorization: Bearer <token>`. Tokens expire after the lifetime set in the service configuration.
- A user only ever sees their own loans; another user's loan id returns 404.
- Every error uses the same body:

```json
{
  "timestamp": "2026-12-15T10:00:00Z",
  "status": 400,
  "error": "Bad Request",
  "message": "Validation failed",
  "fieldErrors": { "principal": "Loan amount must be at least 1" }
}
```

`fieldErrors` is only filled for validation failures.

| Status | Meaning |
| --- | --- |
| 200 | OK |
| 201 | Created (register, create loan) |
| 400 | Validation failed or bad input |
| 401 | Missing, invalid or expired token; wrong login |
| 403 | Logged in, but the role is not allowed (customer calling an admin endpoint) |
| 404 | Loan or installment not found (or not yours) |
| 405 | HTTP method not supported |
| 409 | Conflict: duplicate username, or business rule violated |
| 500 | Unexpected server error (no internal details are returned) |

## Auth service (`/api/auth`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | No | Create an account |
| POST | `/api/auth/login` | No | Log in and receive a JWT |
| GET | `/api/auth/users` | ADMIN | List all users (id, username, full name, role, created at; never the password hash) |

### POST /api/auth/register

Request:
```json
{ "username": "asha", "fullName": "Asha Demo", "password": "Secret@123" }
```
Rules: username 3-30 characters (letters, digits, `.`, `_`, `-`); full name required; password 6-72 characters.

Response `201`:
```json
{ "token": "<jwt>", "userId": 10, "username": "asha", "fullName": "Asha Demo", "role": "CUSTOMER" }
```
Registration always creates a `CUSTOMER`; a role in the request is ignored. The token carries the user id and role.
Errors: `400` validation, `409` username already exists.

### POST /api/auth/login

Request:
```json
{ "username": "demo", "password": "Demo@123" }
```
Response `200`: same shape as register. Errors: `400` blank fields, `401` wrong username or password (same message for both).

## Loan service (`/api/loans`)

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/loans?search=&status=&type=` | List own loans, newest first. `search` matches lender name (partial, case-insensitive); `status` is `ACTIVE` or `CLOSED`; `type` is `PERSONAL`, `HOME`, `CAR`, `EDUCATION` or `OTHER`. |
| GET | `/api/loans/summary` | Dashboard numbers |
| GET | `/api/loans/upcoming-dues?days=7` | Overdue and due-soon installments (default 7 days; `days` must be 0-365, otherwise `400`) |
| GET | `/api/loans/{id}` | One loan with its full schedule |
| POST | `/api/loans` | Create a loan and its schedule |
| PUT | `/api/loans/{id}` | Update a loan |
| DELETE | `/api/loans/{id}` | Delete a loan and its installments |
| POST | `/api/loans/{id}/installments/{no}/pay` | Mark an installment as paid |
| POST | `/api/loans/{id}/prepayment-simulation` | What-if extra payment |

### POST /api/loans

Request:
```json
{
  "lenderName": "Sample Bank",
  "loanType": "PERSONAL",
  "principal": 100000.00,
  "annualInterestRate": 12.00,
  "tenureMonths": 12,
  "startDate": "2026-12-15"
}
```
Rules: lender name required (max 100); type required; principal 1 or more; rate 0-50; tenure 1-480 months; start date required.

Response `201` with a `Location: /api/loans/{id}` header and a `LoanDetailResponse` body (`loan`, `installments`, `totalInterest`, `totalPayable`):
```json
{
  "loan": {
    "id": 4,
    "lenderName": "Sample Bank",
    "loanType": "PERSONAL",
    "principal": 100000.00,
    "annualInterestRate": 12.00,
    "tenureMonths": 12,
    "startDate": "2026-12-15",
    "emiAmount": 8884.88,
    "status": "ACTIVE",
    "paidInstallments": 0,
    "outstandingPrincipal": 100000.00,
    "nextDueDate": "2027-01-15"
  },
  "installments": [ "... 12 rows, see GET /api/loans/{id} ..." ],
  "totalInterest": 6618.53,
  "totalPayable": 106618.53
}
```
The EMI and the first schedule row (interest 1000.00, principal 7884.88, balance 92115.12) were cross-checked against an independent reference calculation. The last installment is 8884.85 because it absorbs rounding.

### GET /api/loans/{id}

Returns the same `LoanDetailResponse` shape (`loan`, `installments`, `totalInterest`, `totalPayable`). Each installment:
```json
{
  "installments": [
    { "installmentNo": 1, "dueDate": "2027-01-15", "emiAmount": 8884.88,
      "principalComponent": 7884.88, "interestComponent": 1000.00,
      "balanceAfter": 92115.12, "status": "PENDING", "paidDate": null }
  ]
}
```
Errors: `404` unknown id or another user's loan.

### PUT /api/loans/{id}

Same body as create. The schedule is regenerated. Error `409` if any installment is already paid and amount, rate, tenure or start date would change (changing only lender name or type is allowed). `404` if not found.

### DELETE /api/loans/{id}

Response `204` with no body. `404` if not found.

### POST /api/loans/{id}/installments/{no}/pay

No body. Response `200` with the updated loan detail. Errors: `404` no such installment; `409` already paid, or an earlier installment is still unpaid (installments must be paid in order). When the last installment is paid, the loan status becomes `CLOSED`.

### POST /api/loans/{id}/prepayment-simulation

Request: `{ "extraAmount": 20000.00 }`. Nothing is saved.

Response `200` (example for the 100000 / 12% / 12-month loan with nothing paid yet):
```json
{
  "outstandingBefore": 100000.00,
  "extraPayment": 20000.00,
  "outstandingAfter": 80000.00,
  "remainingMonthsBefore": 12,
  "remainingMonthsAfter": 10,
  "monthsSaved": 2,
  "interestBefore": 6618.53,
  "interestAfter": 4263.06,
  "interestSaved": 2355.47
}
```
Errors: `400` extra amount below 1, or larger than the outstanding principal; `409` loan already fully repaid.

### GET /api/loans/summary

```json
{ "activeLoans": 2, "closedLoans": 1, "totalOutstanding": 2523456.78,
  "totalMonthlyEmi": 59000.00, "dueSoonCount": 1 }
```
(Values are illustrative; they depend on your data.)

### GET /api/loans/upcoming-dues

```json
[ { "loanId": 4, "lenderName": "Sample Bank", "installmentNo": 1,
    "dueDate": "2027-01-15", "amount": 8884.88, "overdue": false } ]
```
Overdue items are listed first.

## Bank catalogue (`/api/banks`, served by loan-service)

| Method | Path | Role | Description |
| --- | --- | --- | --- |
| GET | `/api/banks` | any logged-in user | List banks, sorted by name |
| POST | `/api/banks` | ADMIN | Add a bank (201); `409` if the name exists |
| PUT | `/api/banks/{id}` | ADMIN | Update a bank; `404` if missing, `409` if the name belongs to another bank |
| DELETE | `/api/banks/{id}` | ADMIN | Delete a bank (204); existing loans keep their lender name |

Request body (POST and PUT):
```json
{ "name": "Northstar Bank", "shortCode": "nstr", "bankType": "PUBLIC", "baseRate": 9.25 }
```
Rules: name required (max 100), short code required (max 10, stored in upper case), `bankType` is `PUBLIC`, `PRIVATE`, `NBFC` or `COOP`, `baseRate` 0-50. Response: `{ "id": 4, "name": "...", "shortCode": "NSTR", "bankType": "PUBLIC", "baseRate": 9.25 }`. A customer calling POST, PUT or DELETE gets `403`.

## Admin portfolio (`/api/admin`, served by loan-service, ADMIN only)

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/admin/summary` | Portfolio numbers |
| GET | `/api/admin/loans?search=&status=&type=&userId=` | All loans with the owner's user id; same filters as the customer list plus `userId` |
| GET | `/api/admin/loans/{id}` | One loan with its schedule and owner id (read-only) |

`GET /api/admin/summary` response:
```json
{
  "totalLoans": 21, "activeLoans": 20, "closedLoans": 1, "customersWithLoans": 8,
  "totalDisbursed": 0.00, "totalOutstanding": 0.00, "totalMonthlyEmi": 0.00,
  "overdueInstallments": 0, "overdueAmount": 0.00,
  "byType":   [ { "label": "HOME", "loans": 6, "outstanding": 0.00 } ],
  "byLender": [ { "label": "Northstar Bank", "loans": 2, "outstanding": 0.00 } ]
}
```
(Values depend on your data. `byLender` lists the top six lenders by number of loans.) Admins cannot pay installments or edit loans; those endpoints use the caller's own user id, so an admin only ever reaches their own (empty) list.

## Security notes

- Tokens are HS256 JWTs signed with `JWT_SECRET`; the same secret is configured in both services and is never stored in the repository.
- Passwords are stored as BCrypt hashes.
- The user id and the role are taken from the verified token, never from the request body or URL.
- The customer-versus-admin check is made on the server for every admin and bank-changing endpoint; hiding menu items in Angular is only for convenience.
