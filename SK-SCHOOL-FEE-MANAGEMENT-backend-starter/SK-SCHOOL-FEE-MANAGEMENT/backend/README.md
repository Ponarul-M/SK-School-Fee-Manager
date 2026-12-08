# SK School Fee Manager Backend

FastAPI + PostgreSQL starter backend for the existing HTML/CSS/JavaScript project.

## Included
- Admin login using Argon2 password hashing and signed JWT tokens.
- Admin-only create/update/archive student operations. Archive is a soft delete and preserves payment history.
- Teacher student-list/detail access restricted to their assigned class and section (teacher account creation is a follow-up admin feature).
- Class/year fee structures with immutable version history.
- **Selected fee-change policy: existing students are affected.** A class fee update creates a new version and reassigns all active students matching that class AND academic year in one transaction. Their current balances are calculated against the new fee totals. Historical payment rows are never edited or deleted.
- Admin payment entry with per-fee-head balance validation, unique receipt identifiers and audit records.
- Student fee statements, payment history and dashboard summary endpoint.

## Local setup (Windows PowerShell)

1. Install Python 3.11+ and PostgreSQL. Create a database named `sk_school_fee`.
2. Open PowerShell in this `backend` directory:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

3. Edit `.env`: set your PostgreSQL password and a long random JWT secret.
4. Create the first admin account:

```powershell
python create_admin.py
```

5. Start the API:

```powershell
uvicorn app.main:app --reload
```

6. Open `http://127.0.0.1:8000/docs` and test the API. Login is `POST /api/auth/login` with JSON `{ "username": "...", "password": "..." }`. Copy the returned access token and use the **Authorize** control in Swagger UI with `Bearer <token>`.

## Key endpoints

| Method | Endpoint | Permission |
|---|---|---|
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/me` | Logged in |
| GET | `/api/students` | Admin / assigned teacher |
| POST | `/api/students` | Admin |
| GET | `/api/students/{id}` | Admin / assigned teacher |
| PUT | `/api/students/{id}` | Admin |
| DELETE | `/api/students/{id}` | Admin (archives only) |
| GET | `/api/classes/{class_name}/fees?academic_year=2026-27` | Logged in |
| PUT | `/api/classes/{class_name}/fees` | Admin |
| GET | `/api/classes/{class_name}/fees/history?academic_year=2026-27` | Admin |
| GET | `/api/students/{id}/fees` | Admin / assigned teacher |
| POST | `/api/payments` | Admin |
| GET | `/api/payments/student/{id}` | Admin |
| GET | `/api/reports/summary` | Admin |

## Example: update Class 8 fees

Call `PUT /api/classes/8/fees` with:

```json
{
  "academic_year": "2026-27",
  "change_note": "Revised fee schedule approved by management",
  "items": [
    {"fee_head": "Books", "amount": "2500.00"},
    {"fee_head": "Uniform", "amount": "3000.00"},
    {"fee_head": "Term Fees", "amount": "18000.00"},
    {"fee_head": "Extra Curriculum", "amount": "1500.00"},
    {"fee_head": "Others", "amount": "500.00"}
  ]
}
```

The response includes `affected_students`. Each active student in Class 8 for 2026-27 is assigned the newly created fee version. Students in other classes, other academic years, and archived students are not changed.

## Important accounting behaviour
- Payments are append-only in this starter. Do not edit or delete a payment row to correct an error; a proper reversal/refund/adjustment workflow should be added before live use.
- Payment history is retained when a student is archived or a fee version changes.
- Fee heads should keep stable names across revisions (for example, keep `Term Fees` spelled consistently). Renaming a fee head needs an explicit accounting migration because historical payment allocations use the fee-head label.
- If revised fees fall below amounts already collected, the statement reports zero balance and an overpayment credit. It does not erase or alter the payment.

## Before production
This is a starter backend, not yet a production deployment. The existing frontend still needs API integration; its current JavaScript uses hard-coded in-memory demo records and demo passwords. Add Alembic migrations, automated tests, teacher account management, payment reversals/refunds, rate limiting, secure HTTPS deployment, backups and restore tests before using real school data. Do not publish `.env` or use demo credentials.
