## 🚀 Getting Started

### Prerequisites
Before you begin, ensure you have the following installed on your machine:
* **Node.js** (v18 or higher recommended)
* **.NET 8.0 / 10.0 SDK** (or matching version for the backend)
* **PostgreSQL** (running locally or remotely)

---

### 1️⃣ Backend Setup (.NET / C#)
The backend serves as the REST API and manages the PostgreSQL database connection.

1. Open a terminal and navigate to the backend folder:
   ```bash
   cd backend
   ```
2. **Configure the Database**: Open `appsettings.json` and ensure your PostgreSQL `DefaultConnection` string has the correct username, password, and port for your local database.
3. **Set up the Database Schema**: All Sprint 2 and Sprint 3 database tables (`DailyWorkRecord`, `WeeklyEstimation`, `TranslationDefect`, `ProjectEditorAccess`) and column migrations are automatically applied on server startup. You can also execute `seed_data_pgadmin.sql` in pgAdmin.
4. **Run the Server**:
   ```bash
   dotnet run
   ```
   The backend API will start running (typically on `http://localhost:5156`). Leave this terminal open.

---

### 2️⃣ Frontend Setup (React + Vite)
The frontend is a modern React application built with Vite and Tailwind CSS.

1. Open a **new** terminal window and navigate to the frontend folder:
   ```bash
   cd frontend
   ```
2. **Install Dependencies**:
   ```bash
   npm install
   ```
3. **Start the Development Server**:
   ```bash
   npm run dev
   ```
4. **Access the Application**: Open your browser and navigate to the URL provided in the terminal (usually `http://localhost:5173`).

---

### 🔑 Pre-configured Accounts & Roles
You can log in directly using the 1-click test buttons on the login page or using the following credentials:
* **Translator**: Initials: `MZ` | Password: `Madi2007` (Access to Translator Workspace, Live Task Search, 2-decimal Daily Work Logging, and Friday Weekly Estimation & Document Submission)
* **Project Manager**: Initials: `DI` | Password: `Damir2006` (Access to Project Watchlist, Activity Creation form, and Chief Editor Reassignment & Bottleneck Allocation)
* **Chief Editors**:
  - Initials: `DD` | Password: `Dulat2007` (Lead Chief Editor)
  - Initials: `KS` | Password: `Kausar2026` (Senior Chief Editor)
  - Initials: `AS` | Password: `Assel2026` (Associate Chief Editor)
  - Initials: `AU` | Password: `Alsu2026` (QA Chief Editor)

---

## 📦 Sprint 2 (Iteration 2): Authentication & Core Translator Loop
* **Story #3 - Authentication & Role-Based Navigation**:
  - Secure JWT authentication with session validation (`/api/auth/login`, `/api/auth/me`).
  - Automatic role-based routing protecting private workspace views.
  - Fully responsive layout for mobile, tablet, and desktop viewports.
  - Distinct landing views tailored for Translators vs. Managers.
* **Story #4 - Live Task Search**:
  - Live fuzzy matching search bar in the Translator workspace.
  - Backend search algorithm supporting project numbers, titles, and typo-tolerant Levenshtein queries.
* **Story #5 - Log Daily Progress**:
  - Two-decimal precision daily log input (`0.01%` to `100.00%`).
  - Auto-calculating math preview, quick presets, and cumulative progress tracking.
  - Endpoints (`POST /api/activities/{id}/daily-logs`, `GET /api/activities/{id}/daily-logs`, `DELETE /api/activities/{id}/daily-logs/{logId}`).
  - PostgreSQL `DailyWorkRecord` database table for audit and history logging.

---

## 📦 Sprint 3 (Iteration 3): Editorial Review Workflows
* **Story #6 - Weekly Estimation & Review Submission**:
  - Weekly estimation submission modal with remaining hours & percentage inputs, document attachment mechanism (`.DOCX`, `.PDF`, etc.), and completed weekly text notes.
  - Historical tracking persisted in the PostgreSQL `WeeklyEstimation` table (`POST /api/activities/{id}/weekly-estimations`, `GET /api/activities/{id}/weekly-estimations`).
  - Friday submission workflow transitioning activity status flags to `'In Review'`.
* **Story #7 - Defect Logging & Rejection**:
  - Editorial error recording interface with mistake category, severity (`Minor`, `Major`, `Critical`), location reference, and revision comment fields (`POST /api/activities/{id}/defects`, `GET /api/activities/{id}/defects`).
  - Status toggles (`PUT /api/activities/{id}/review-status`) for sending work back to the Translator (`'Revision Requested'`), keeping in `'In Review'`, or marking `'Approved'`.
  - Real-time defect alert banner and resolution tracking in the Translator workspace.
* **Story #8 - Reassign Editors**:
  - Project Manager reassignment dropdown modal for temporary secondary Chief Editor allocation (`PUT /api/projects/{id}/reassign-editor`, `GET /api/employees/chief-editors`).
  - Database permissions table (`ProjectEditorAccess`) and backend authorization allowing secondary Chief Editors full access to review metrics, defect logging, and status toggles.

---

## 📦 Sprint 4 (Iteration 4): Automations & Data Sync
* **Story #9 - Dynamic Remaining Workload Recalculation**:
  - Automatic backend formula recalculating Total Remaining % and remaining hours based on defect severity and correction volume (Critical: +20%, Major: +10%, Minor: +5%, with minimum 15% rejection setback).
  - Dual-layer dynamic progress bars rendering effective progress, base translated progress, and striped correction setback regions across the Translator workspace, project detail view, and Watchlist.
  - Reactive recalculation endpoints (`GET /api/activities/{id}/workload`, `POST /api/activities/{id}/defects`, `PATCH /api/activities/{id}/defects/{defectId}/resolve`, `PUT /api/activities/{id}/review-status`).
* **Story #10 - Missing Entry Automations**:
  - Background automation worker (`BackgroundAutomationWorker`) running periodic and end-of-day checks to identify active translators missing daily progress logs or Friday weekly estimations.
  - Interactive in-app `NotificationBell` component with real-time unread badge counters, category filtering, and 1-click action triggers ("Log Work Now", "Submit Estimation").
  - Persistent alert notifications in PostgreSQL `AlertNotification` table (`/api/automations/alerts`, `/api/automations/trigger-missing-log-check`) with auto-dismissal when logs or estimations are submitted.
* **Story #11 - Automated Project Status**:
  - Background velocity calculation service (`AutomationsService`) comparing translator daily progress rate against remaining calendar days to project target `DueDate`.
  - Dynamic SLA risk status flags (`🟢 On Track`, `🟡 At Risk`, `🔴 Delayed`) and delay warning pills on the Project Manager Watchlist.
  - Automated project health KPI cards and quick filter tabs on the Manager Watchlist for instant tracking of bottlenecks and overdue milestones.

---

## 📦 Sprint 5 (Iteration 5): Resource Schedules & Overviews
* **Story #12 - Translator Availability Overview**:
  - PM resource schedule endpoint (`GET /api/management/translator-availability`) aggregating active project remaining hours, weekly capacity utilization, and next free date per Translator.
  - Interactive 14-day calendar availability matrix (`TranslatorAvailabilityView`) visualizing daily capacity load (`Free`, `Light`, `Optimal`, `Overloaded`, `Weekend`) with week navigation, day-cell project breakdowns, and 1-click activity assignment.
* **Story #13 - View Translator Mistakes**:
  - Aggregate PostgreSQL SQL queries (`GET /api/management/translator-mistakes`, `GET /api/management/translator-mistakes/{translatorId}`) tracking historical mistake counts, severity breakdowns, and top mistake categories per translator.
  - Compact PM Mistakes Overview (`TranslatorPerformanceView`) highlighting translators flagged for coaching with severity filters and drill-down coaching reports.
* **Story #14 - Pin High-Priority Projects**:
  - Boolean `pinned` and `pinned_at` columns on the PostgreSQL `Project` table with toggle and filtered executive watchlist endpoints (`PATCH /api/projects/{id}/pin`, `GET /api/projects/executive-watchlist`, `GET /api/projects?pinnedOnly=true`).
  - Executive Watchlist UI (`ExecutiveWatchlistView`) displaying pinned critical projects with executive KPI cards, SLA risk warnings, dual-layer progress tracking, and quick-pin controls.
