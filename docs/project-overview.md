# Project overview

## Business problem

People with more than one loan (personal, home, car, education) usually track EMIs, due dates and balances in their head or on paper. They miss due dates, do not know how much principal is still outstanding, and cannot easily judge whether an extra payment is worthwhile.

## Objectives

1. Let a user record loans and see the EMI and the complete repayment schedule, calculated correctly.
2. Track which installments are paid and the remaining principal.
3. Show what a prepayment would save, in months and interest.
4. Remind the user of overdue and upcoming EMIs.
5. Demonstrate a clean microservices design: separate services, own databases, a gateway and service discovery, secured with JWT.

## Scope

In scope: registration and login, loan CRUD, search and filter, stored repayment schedule, marking installments paid, prepayment simulator, reminders and a summary dashboard, validation and error handling on both sides, tests and documentation.

Out of scope: real payments, bank integrations, e-mail or SMS delivery, floating interest rates, multi-currency, an administrator editing or paying on a customer's behalf.

## Actors and roles

| Actor | Description |
| --- | --- |
| Customer | Registers, logs in, manages only their own loans. |
| Administrator | Seeded account. Views every customer's loans read-only, sees portfolio statistics and the customer list, and manages the bank catalogue. Cannot pay or edit a customer's loan. |

## Functional requirements

| ID | Requirement |
| --- | --- |
| FR1 | A visitor can register with username, full name and password; usernames are unique. |
| FR2 | A registered user can log in and receives a token; logging out discards it. |
| FR3 | A user can create a loan (lender, type, amount, annual rate, tenure in months, start date). |
| FR4 | The system calculates the EMI and generates the full schedule and stores it as installments of the loan. |
| FR5 | A user can view, edit and delete their loans. Terms (amount, rate, tenure, start date) cannot be changed once an installment is paid. |
| FR6 | A user can search loans by lender name and filter by status and type. |
| FR7 | A user can mark installments as paid, in order. The loan closes when the last one is paid. |
| FR8 | A user can simulate an extra lump-sum payment and see months and interest saved (EMI unchanged). |
| FR9 | A user can see overdue and due-within-7-days installments and a summary (active loans, outstanding principal, total monthly EMI). |
| FR10 | A customer can never see or change another user's loans. |
| FR11 | A customer can pick the lender from a bank catalogue; the bank's base rate is suggested. |
| FR12 | An administrator can view all loans (filter by customer, status, type), a portfolio dashboard, and the customer list. |
| FR13 | An administrator can add, edit and delete banks in the catalogue. |
| FR14 | Public registration creates customers only; administrator actions are refused for customers (HTTP 403). |

## Non-functional requirements

| ID | Requirement |
| --- | --- |
| NFR1 | Passwords are stored only as BCrypt hashes; secrets are never committed. |
| NFR2 | All loan, bank and admin endpoints require a valid, unexpired JWT; admin endpoints also require the ADMIN role. |
| NFR3 | Input is validated in the browser and again on the server; errors come back in one consistent JSON format. |
| NFR4 | Money is handled with `BigDecimal` and `DECIMAL(15,2)`, rounded half-up to 2 places. |
| NFR5 | Data persists in MySQL across restarts. |
| NFR6 | The project can be started from a clean clone by following the execution guide. |

## Assumptions and limitations

- Interest is fixed-rate and calculated monthly on the reducing balance; the first EMI falls due one month after the start date.
- A loan's last installment absorbs rounding differences, so principal parts always add up exactly.
- The prepayment simulator keeps the EMI unchanged and shortens the tenure; it assumes the extra payment is made now. Its payoff calculation treats a final payment within 1.00 of the EMI as the last one.
- Reminders are computed when requested; nothing is sent automatically.
- One currency (INR formatting in the UI).
