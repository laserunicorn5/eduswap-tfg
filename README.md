# 🎓 EduSwap — University Time-Credit Skill-Sharing Platform

**EduSwap** is a full-stack web application developed as a Final Degree Project (TFG) for the *Bachelor's Degree in Techniques for Software Application Development* at the **Universitat Oberta de Catalunya (UOC)**.

Traditional peer-to-peer skill exchanges rely on direct mutual swaps, creating a "double coincidence of wants" problem. EduSwap solves this with an escrow-backed **Time Credit** economy (`1 hour taught = 1 Time Credit`) exclusively for verified university students—removing financial barriers to tutoring while preventing double-spending, no-shows, and ledger discrepancies.

---

## Key Features (CAT 3 MVP — `v0.3.0-cat3`)

* **Institutional `.edu` Onboarding & Cold-Start Credit:** Validates university `.edu` email addresses and automatically allocates **1 Introductory Time Credit** upon registration.
* **Skill Catalog & Discovery:** Browse and filter skills by category (`Programming`, `Mathematics`, `Languages`, `Arts`) or keyword; publish, edit, pause/activate, or safely delete your own offerings from **My Profile**.
* **Exam Mode:** One-click sidebar toggle to temporarily hide all of your offered skills during exam periods.
* **ACID Time-Credit Escrow Engine:**
  * Booking a 1-hour session locks 1 credit from the learner in `ESCROW` using PostgreSQL transactions (`BEGIN ... COMMIT`) and row-level locking (`SELECT ... FOR UPDATE`).
  * Credits transfer (`TRANSFERRED`) to the tutor only after **mutual completion confirmation**.
  * Cancellations enforce the **24-hour policy** (learner refund if canceled >24h ahead or by the tutor; tutor compensation if canceled by the learner <24h ahead).
  * Canceled & refunded sessions can be cleanly deleted while active or settled ledger records remain immutable.
  * Flagging a no-show or issue transitions the transaction to `FROZEN` for Administrator resolution (`REFUND` or `TRANSFER`).
* **Session Chat & Live Notifications:** Accepted sessions unlock a persistent chat log with 5-second background polling, unread sidebar/button badges, and clickable toast notifications.
* **Credit Wallet & Audit Ledger:** Real-time credit balance badge and full transaction history (`ESCROW`, `TRANSFERRED`, `REFUNDED`, `FROZEN`).

---

## Tech Stack & Repository Structure

* **Frontend:** React.js (Vite) + Tailwind CSS
* **Backend:** Node.js + Express.js REST API
* **Database:** PostgreSQL (hosted on Supabase via IPv4 Session Pooler)
* **Testing:** Jest + Supertest (live E2E integration suite)

```text
eduswap-tfg/
├── client/                  # React + Tailwind CSS Single Page Application
├── server/                  # Express REST API, ACID escrow logic & Jest E2E tests
│   ├── tests/escrow.test.js # Automated E2E Time-Credit verification suite
│   ├── app.js               # API routes & PostgreSQL transaction logic
│   ├── index.js             # Server entry point (port 5000)
│   └── .env.example         # Environment configuration template
├── database/
│   ├── schema.sql           # Normalized 3NF PostgreSQL DDL
│   └── seed.sql             # Sample users and skill offerings
└── start-eduswap.bat        # 1-click Windows dependency check & launcher
```

---

## Getting Started

### Prerequisites
* **Node.js** (v18 or higher) and **npm**
* Access to a **PostgreSQL 15+** database (either the provided Supabase Session Pooler URI or your own local PostgreSQL instance)

### 1. Clone the Repository
```bash
git clone https://github.com/laserunicorn5/eduswap-tfg.git
cd eduswap-tfg
```

### 2. Configure the Database (`server/.env`)
Copy `server/.env.example` to `server/.env`:
```env
PORT=5000
DATABASE_URL=postgresql://USER:PASSWORD@HOST:PORT/DATABASE
```
* **Supabase:** Paste the live Supabase IPv4 Session Pooler `DATABASE_URL` provided privately in the UOC Virtual Campus delivery comments.
* **Own PostgreSQL Instance:** Execute `database/schema.sql` followed by `database/seed.sql` on your PostgreSQL database and point `DATABASE_URL` to it.

### 3. Launch the Application

**Option A — Windows 1-Click Launcher:**
Double-click `start-eduswap.bat` in the project root. It installs missing dependencies and starts both the Express API (`http://localhost:5000`) and React frontend (`http://localhost:5173`).

**Option B — Manual Startup (Windows / macOS / Linux):**
```bash
# Terminal 1 — Backend API
cd server
npm install
npm start

# Terminal 2 — React Frontend
cd client
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser.

---

## Pre-Seeded Test Accounts

*(Any password is accepted in the MVP login form.)*

| Role | Email | Initial Credits | Notes |
| :--- | :--- | :---: | :--- |
| **Learner** | `lneto@uoc.edu` | 2 | Ready to book sessions and test escrow |
| **Tutor** | `marta.g@uoc.edu` | 1 | Offers *Python & Data Science* and *Calculus II* |
| **Admin** | `admin@uoc.edu` | 0 | Authorized for dispute resolution endpoint |

You can also click **Register** and create a new account with any `.edu` email address to test automatic 1-credit cold-start onboarding.

---

## Running Automated E2E Tests

With `server/.env` configured, run the Jest + Supertest suite against the live PostgreSQL database:

```bash
cd server
npm test
```

The suite (`server/tests/escrow.test.js`) validates 6 end-to-end invariants—including `.edu` email enforcement, cold-start allocation, atomic escrow locking, zero-credit double-spend prevention, mutual completion transfer, and role-based dispute resolution—and automatically cleans up all synthetic test rows after execution.

---

## Roadmap (CAT 4 — Final Submission)
* Admin Dispute Resolution UI (`AdminPanel.jsx`) for inspecting `DISPUTED` sessions and chat logs
* Peer star ratings and session reviews (`FR-09`)
* Cloud deployment (Vercel + Render) and final video demonstration ?

---

## Author & License
* **Author:** Lucas Neto Ferreira — Universitat Oberta de Catalunya (UOC)
* **License:** Creative Commons Attribution-NonCommercial-NoDerivs 3.0 (CC BY-NC-ND 3.0)
