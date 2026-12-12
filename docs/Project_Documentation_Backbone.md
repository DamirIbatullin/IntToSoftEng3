# Project Documentation Backbone — EasyLang

> **Formatting & Submission Rules (from Project Documentation Requirements):**
> - **File format:** PDF (`.pdf`), **maximum 20 MB**
> - **Exact filename:** `Project#(number of project) documentation - practice group#(number of group).pdf` *(Example: `Project 1 documentation- 03P.pdf`)*
> - **Font & spacing:** **Times New Roman, 12 pt**, **line spacing 1.0**
> - **Pagination:** **Every major section (Sections 1–8) MUST start on a new page.**
> - **Assessment weight:** Documentation = **70%** of total project grade (Video presentation = **30%**). Graded competitively on **Accuracy (50%)**, **Attractiveness (20%)**, **Innovativeness (15%)**, **Complexity (10%)**, and **Prospective (5%)**.

---

## Title Page (Cover Page — Recommended for Attractiveness 20%)

- **Project Title:** EasyLang — Translation Activity Monitoring, Editorial Review & Resource Management System
- **Project #:** `[Insert Project Number]`
- **Practice Group #:** `[Insert Practice Group Number, e.g., 03P]`
- **Repository URL:** `https://github.com/DamirIbatullin/IntToSoftEng3`
- **Live Deployed Application URL:** `[Insert Render / Production Frontend URL]`
- **Figma / Design Repository URL:** `[Insert Public Figma Link]`
- **Team Members & Roles:**
  - `[Full Name 1]` — `[Role, e.g., Project Manager / Backend Lead]`
  - `[Full Name 2]` — `[Role, e.g., Frontend Lead / UI-UX Designer]`
  - `[Full Name 3]` — `[Role, e.g., QA / Testing & Automation Lead]`
  - `[Full Name 4]` — `[Role, e.g., Full-Stack Developer / Database & Deployment]`
- **Date:** `[Insert Submission Date]`

---

`[PAGE BREAK — Start Section 1 on a new page]`

# 1. Project Requirements Specification

This section defines the complete requirements specification for **EasyLang**, covering all User/Stakeholder stories, mapped Functional System Requirements, Non-Functional System Requirements, and Implementation/Transition Requirements.

| # | TypeOfReq | Definition | Related to |
| :--- | :--- | :--- | :--- |
| **1** | **User/Stakeholder** | | |
| 1.1 | | Create translation projects with complexity presets, due dates, primary/assisting translators, and Chief Editors | Project Manager / Department Manager |
| 1.2 | | Budget and update Chief Editor review hours per project | Chief Editor |
| 1.3 | | Register and log in securely with role-based redirection to tailored workspaces | All Users (PM, Translator, Chief Editor) |
| 1.4 | | Search assigned translation activities in real time using live fuzzy/typo-tolerant matching | Translator |
| 1.5 | | Log daily translation progress with two-decimal percentage precision (`0.01%–100.00%`), pages, hours, and notes, and delete erroneous logs | Translator |
| 1.6 | | Submit Friday weekly estimations (remaining hours, remaining %, completed summary, and document attachment metadata) for editorial review | Translator |
| 1.7 | | Log translation defects (category, severity, location, revision comment), resolve defects, and toggle activity review status (`Revision Requested`, `In Review`, `Approved`) | Chief Editor |
| 1.8 | | Reassign Lead Chief Editor or allocate a temporary Secondary Chief Editor with shared review permissions | Project Manager / Chief Editor |
| 1.9 | | Automatically recalculate remaining workload percentage and hours when defects are logged, resolved, or rejected | System / Translator / Chief Editor / PM |
| 1.10 | | Detect missing daily logs and Friday weekly estimations automatically and surface dismissible in-app alerts | System / Translator / PM |
| 1.11 | | Synchronize project health status (`On Track`, `At Risk`, `Delayed`) and velocity metrics automatically against project due dates | System / Project Manager |
| 1.12 | | View a 14-day translator availability and capacity matrix with daily workload breakdowns and quick assignment | Project Manager / Department Manager |
| 1.13 | | View aggregated translator mistake statistics, severity breakdowns, and drill-down coaching reports | Project Manager / Department Manager |
| 1.14 | | Pin high-priority projects to an Executive Watchlist with KPI summaries | Project Manager / Department Manager |
| 1.15 | | Detect week-over-week rising expected hours and flag projects at risk of delay | System / Project Manager |
| 1.16 | | Transfer open translation activities from one translator to another while preserving historical logged hours and audit trails | Project Manager / Department Manager |
| 1.17 | | Export client-project billable hours in JSON/CSV and expose a secure external invoice feed | Department Manager / Project Manager |
| **2** | **Functional** | | |
| 2.1 | | Provide project creation form and `POST /api/projects` endpoint that auto-populates default planned/review hours (`Low`: 14h/4h, `Medium`: 28h/7h, `High`: 42h/12h) and creates the initial activity | User/Stakeholder (1.1) |
| 2.2 | | Allow Chief Editors and Managers to update `review_hours` via `PUT /api/projects/{id}/review` and view paginated projects (7/page on Chief Editor Dashboard) | User/Stakeholder (1.2) |
| 2.3 | | Issue JWT Bearer tokens via `POST /api/auth/login`, register users with BCrypt-hashed passwords (`POST /api/auth/register`), validate sessions (`GET /api/auth/me`), and route strictly by role | User/Stakeholder (1.3) |
| 2.4 | | Query `GET /api/projects/my-activities?search=...` supporting project numbers, activity/project titles, and Levenshtein typo-tolerant matching with debounced live filtering | User/Stakeholder (1.4) |
| 2.5 | | Validate and store daily progress entries (`0.01%–100.00%`, enforcing cumulative `<= 100.00%`) via `POST/GET/DELETE /api/activities/{id}/daily-logs` in `DailyWorkRecord` | User/Stakeholder (1.5) |
| 2.6 | | Persist Friday estimations and attachment metadata (`.DOCX`, `.PDF`, etc.) in `WeeklyEstimation` via `POST/GET /api/activities/{id}/weekly-estimations`, transitioning status to `In Review` | User/Stakeholder (1.6) |
| 2.7 | | Store editorial defects in `TranslationDefect` (`POST/GET/DELETE /api/activities/{id}/defects`, `PATCH .../resolve`) and update status via `PUT /api/activities/{id}/review-status` | User/Stakeholder (1.7) |
| 2.8 | | Update `chief_editor_id` and `secondary_chief_editor_id` (`PUT /api/projects/{id}/reassign-editor`) and grant shared review/defect/status access via `ProjectEditorAccess` | User/Stakeholder (1.8) |
| 2.9 | | Recalculate setback (`Critical`: +20%, `Major`: +10%, `Minor`: +5%, min 15% on `Revision Requested`), effective progress, and remaining hours via `GET /api/activities/{id}/workload` and render dual-layer progress bars | User/Stakeholder (1.9) |
| 2.10 | | Run periodic `BackgroundAutomationWorker` checks (15-min interval) and manual triggers (`POST /api/automations/trigger-missing-log-check`), storing `AlertNotification` items and auto-dismissing upon submission | User/Stakeholder (1.10) |
| 2.11 | | Compute `calculated_velocity`, `required_velocity`, `projected_delay_days`, and `health_status` via `AutomationsService` and `POST /api/automations/sync-project-statuses` | User/Stakeholder (1.11) |
| 2.12 | | Aggregate active project remaining hours, weekly capacity utilization, and next free date per translator via `GET /api/management/translator-availability` into a 14-day matrix | User/Stakeholder (1.12) |
| 2.13 | | Aggregate mistake counts, severity totals, and top error categories per translator via `GET /api/management/translator-mistakes` and `/{translatorId}` | User/Stakeholder (1.13) |
| 2.14 | | Toggle `pinned` and `pinned_at` on `Project` (`PATCH/PUT /api/projects/{id}/pin`) and serve the filtered Executive Watchlist (`GET /api/projects/executive-watchlist`) | User/Stakeholder (1.14) |
| 2.15 | | Compare week-over-week expected remaining hours (`GET /api/automations/delay-detection`, `POST /api/automations/trigger-delay-detection`) and render a Flagged Delay Risk banner | User/Stakeholder (1.15) |
| 2.16 | | Fetch open tasks (`GET /api/management/translators/{id}/open-tasks`), transfer ownership (`POST /api/management/transfer-tasks`), preserve prior logged hours, and record `TaskTransferLog` (`GET /api/management/transfer-logs`) | User/Stakeholder (1.16) |
| 2.17 | | Generate JSON/CSV billing payloads (`GET /api/billing/export`) preserving historical translator hours after transfers, plus machine-to-machine `GET /api/billing/external-invoice-feed` protected by `X-Billing-Api-Key` or Manager JWT | User/Stakeholder (1.17) |
| **3** | **Non-functional** | | |
| 3.1 | | Support concurrent multi-user requests across ~80 translators, 40+ projects, and 400+ activities without thread blocking or connection exhaustion (verified with 50 concurrent logins/queries in `stress_test.py`) | Scalability |
| 3.2 | | Enforce stateless JWT Bearer authentication (`HS256`), BCrypt password hashing (`BCrypt.Net-Next`), role-based authorization checks, and `X-Billing-Api-Key` verification for external feeds | Security |
| 3.3 | | Prevent invalid progress mutations (`<= 0%`, `> 100%` cumulative) with HTTP `400 Bad Request` validation and execute idempotent startup database migrations in isolated statements | Reliability |
| 3.4 | | Enable translators to search a task and log daily progress in under 30 seconds via auto-calculating progress previews, quick presets, and role-specific dashboards | Usability |
| 3.5 | | Process API reads/writes (`GET /api/projects`, `POST /api/activities/{id}/daily-logs`, live search) in under 500 ms under normal load | Efficiency / Performance |
| 3.6 | | Expose all core data and automation workflows over RESTful HTTP+JSON endpoints (`application/json` and `text/csv` for billing) with OpenAPI support | Integrity / Interoperability |
| 3.7 | | Run `BackgroundAutomationWorker` continuously alongside the ASP.NET Core web host for 24/7 monitoring when deployed | Availability |
| 3.8 | | Operate seamlessly across modern desktop and mobile browsers (Chrome, Edge, Firefox, Safari) with responsive Tailwind CSS layouts | Portability |
| **4** | **Implementation/Transition** | | |
| 4.1 | | Backend must run on **.NET 10.0** (`net10.0`) inside Linux Docker containers (`mcr.microsoft.com/dotnet/aspnet:10.0`) or Windows/macOS local environments with PostgreSQL | Platform & Runtime |
| 4.2 | | Frontend must build via **Vite 8 + React 19 + Tailwind CSS v4** and point to the backend via the `VITE_API_URL` environment variable | Build & Deployment |
| 4.3 | | Initial database schema, Sprint 2–6 tables/columns, and sample users/projects must be provisioned automatically via `Program.cs` startup migrations and `seed_data_pgadmin.sql` | Data Migration & Seeding |
| 4.4 | | Pre-configured role accounts (`MZ`, `DI`, `DD`, `KS`, `AS`, `AU`) and 1-click quick-login buttons must be available for evaluation and user onboarding | Training / Transition |

---

`[PAGE BREAK — Start Section 2 on a new page]`

# 2. Project Main Functions (Features, Tasks)

This section presents the complete **Annotated Task List** organized by user role (Work Area), detailing the user story, brief definition, and business problem solved.

### Annotated Task List

| Work Area / User Story |
| :--- |
| **Work area: 1. Project / Department Manager (`DI`)** |
| **US1.1:** As a Project Manager, I want to create translation projects with complexity levels, due dates, and assigned translators/Chief Editors.<br>**Brief Definition:** Project & Activity Creation.<br>**Problem:** Manually estimating planned/review hours and assigning staff in spreadsheets is error-prone and slow. |
| **US1.2:** As a Project Manager, I want to reassign Lead or Secondary Chief Editors on a project with a note.<br>**Brief Definition:** Editorial Workload Reassignment.<br>**Problem:** Review bottlenecks occur when a single Chief Editor is overloaded or unavailable. |
| **US1.3:** As a Project Manager, I want to view automated project health statuses (`On Track`, `At Risk`, `Delayed`) and SLA velocity KPIs on the Watchlist.<br>**Brief Definition:** Automated Project Health & Velocity Sync.<br>**Problem:** Managers discover overdue projects too late when tracking progress manually. |
| **US1.4:** As a Project Manager, I want to inspect a 14-day Translator Availability Matrix showing daily capacity load (`Free`, `Light`, `Optimal`, `Overloaded`).<br>**Brief Definition:** Translator Availability Overview.<br>**Problem:** Assigning new activities without seeing existing workload causes translator burnout and missed deadlines. |
| **US1.5:** As a Project Manager, I want to view aggregated translator mistake counts, severity breakdowns, and coaching flags.<br>**Brief Definition:** Translator Mistakes & Coaching Overview.<br>**Problem:** Repeated quality issues across projects go unnoticed without historical defect aggregation. |
| **US1.6:** As a Project Manager, I want to pin critical projects to an Executive Watchlist.<br>**Brief Definition:** Pin High-Priority Projects.<br>**Problem:** High-stakes client projects get buried among 40+ active projects on the main table. |
| **US1.7:** As a Project Manager, I want to see week-over-week rising expected hours and predictive delay alerts.<br>**Brief Definition:** Predictive Delay Detection.<br>**Problem:** Static status checks miss projects whose remaining workload is creeping upward week over week. |
| **US1.8:** As a Project Manager, I want to transfer open tasks between translators in one click while preserving already-logged hours.<br>**Brief Definition:** One-Click Task Transfer Wizard.<br>**Problem:** Reassigning tasks manually risks losing historical work records for payroll and billing. |
| **US1.9:** As a Department/Project Manager, I want to export project billable hours in JSON/CSV and provide an external invoice feed.<br>**Brief Definition:** Billing & Invoicing Export.<br>**Problem:** Accounting teams lack an accurate, auditable feed of billable hours—especially after task transfers. |
| **Work area: 2. Translator (`MZ`, `ZA`, `BK`, `LO`)** |
| **US2.1:** As an employee, I want to sign in securely and be routed straight to my role-specific workspace.<br>**Brief Definition:** Authentication & Role-Based Navigation.<br>**Problem:** Shared views expose sensitive management/editorial controls and clutter translator workflows. |
| **US2.2:** As a Translator, I want to search my assigned activities in real time even with minor typos.<br>**Brief Definition:** Live Fuzzy Task Search.<br>**Problem:** Finding a specific project among many assigned tasks wastes time without typo-tolerant search. |
| **US2.3:** As a Translator, I want to log daily translation progress with 2-decimal precision (`0.01%–100.00%`) and view cumulative progress.<br>**Brief Definition:** Daily Work Progress Logging.<br>**Problem:** Coarse integer tracking fails to capture partial-page daily translation output accurately. |
| **US2.4:** As a Translator, I want to submit Friday weekly estimations with remaining hours, summary notes, and document attachments for review.<br>**Brief Definition:** Weekly Estimation & Friday Review Submission.<br>**Problem:** Chief Editors lack structured weekly handoffs and remaining-effort forecasts before reviewing files. |
| **Work area: 3. Chief Editor (`DD`, `KS`, `AS`, `AU`)** |
| **US3.1:** As a Chief Editor, I want to budget and update review hours per project.<br>**Brief Definition:** Review Hours Budgeting.<br>**Problem:** Editorial review time is untracked and unbudgeted against project complexity. |
| **US3.2:** As a Chief Editor, I want to log categorized defects (`Minor`, `Major`, `Critical`), toggle review status (`Revision Requested`, `In Review`, `Approved`), and mark defects resolved.<br>**Brief Definition:** Defect Logging & Editorial Rejection.<br>**Problem:** Unstructured email feedback makes it hard to track specific errors and verify fixes. |
| **Work area: 4. Automated Background System (`BackgroundAutomationWorker` & `AutomationsService`)** |
| **US4.1:** As the system, I want to automatically recalculate effective progress, correction setback %, and remaining hours whenever defects or review statuses change.<br>**Brief Definition:** Dynamic Remaining Workload Recalculation.<br>**Problem:** Progress bars remain misleadingly high when critical defects force rework. |
| **US4.2:** As the system, I want to periodically check for missing daily logs and Friday estimations and deliver in-app notifications that auto-dismiss when resolved.<br>**Brief Definition:** Missing Entry Automations & Notification Bell.<br>**Problem:** Translators forget to log daily/weekly updates, leaving managers with stale metrics. |

---

`[PAGE BREAK — Start Section 3 on a new page]`

# 3. Project System Architecture

### Architecture Diagram

![EasyLang Software System Architecture](./images/system_architecture.png)

### Legend
- **`<<Component>>` Box:** Internal software subsystem/layer (Frontend SPA, REST API Controllers, Background Worker/Services, EF Core ORM).
- **Cylinder (`PostgreSQL Database`):** Relational Database Management System (RDBMS) persisting all operational and audit entities.
- **Solid Arrow (`HTTPS <<JSON>>` / `Npgsql`):** Synchronous request-response communication over the labeled protocol and payload format.
- **Dashed Arrow / Cross-cutting Boundary:** Shared infrastructure concerns applied across API endpoints (JWT Authentication, BCrypt, CORS, OpenAPI).

### Remarks & Comments on Architecture Elements
1. **React 19 + Vite Single-Page Application (`frontend/`):** Renders role-isolated workspaces (`Dashboard.jsx` for Managers, `TranslatorDashboard.jsx` for Translators, `ChiefEditorDashboard.jsx` for Chief Editors) using Tailwind CSS v4 and communicates with the backend via `API_URL` (`frontend/src/config.js`).
2. **ASP.NET Core 10 REST API (`backend/Controllers/`):** Exposes 7 domain controllers (`AuthController`, `ProjectsController`, `ActivitiesController`, `ManagementController`, `AutomationsController`, `BillingController`, `EmployeesController`) following MVC controller conventions with DTO validation.
3. **Background & Automation Engine (`backend/Services/`):** `BackgroundAutomationWorker` (`BackgroundService`) runs every 15 minutes, invoking `AutomationsService` to detect missing logs (Story #10), synchronize project SLA velocity (Story #11), and run week-over-week delay detection (Story #15).
4. **PostgreSQL + EF Core (`backend/Data/AppDbContext.cs`):** Persists relational entities using `Npgsql.EntityFrameworkCore.PostgreSQL` and executes idempotent schema migrations on startup (`Program.cs`).
5. **Cross-Cutting Security & Integration:** Secures user sessions with `HS256` JWT Bearer tokens and `BCrypt.Net-Next` password hashing, enforces origin rules via CORS (`FRONTEND_URL`), and supports machine-to-machine billing integration via `X-Billing-Api-Key`.

---

`[PAGE BREAK — Start Section 4 on a new page]`

# 4. Project Data Modeling

### E/R Diagram

![EasyLang E/R Diagram](./images/er_diagram.jpg)

### Notes About Non-Trivial Entities
- **`Employee`:** Stores all system actors (`Project Manager`, `Department Manager`, `Translator`, `Chief Editor`) differentiated by `role`, with `initials` used for authentication and compact dashboard badges (`full_name` and `occupation` added in Sprint 6 for profile cards).
- **`TranslatorAvailability`:** Tracks translator availability windows (`start_date`, `end_date`, `status`) supporting resource scheduling alongside dynamically computed active project workload.
- **`Project`:** Stores project identifiers (`project_number`, `name`), `complexity_level`, `review_hours`, `pinned`/`pinned_at` priority flags, and manager/editor assignments (`project_manager_id`, `chief_editor_id`, `secondary_chief_editor_id`). In production PostgreSQL, Sprint 4 added automated SLA velocity columns (`due_date`, `health_status`, `calculated_velocity`, `required_velocity`, `projected_delay_days`).
- **`ProjectEditorAccess`:** Fine-grained authorization table granting secondary/assistant Chief Editors explicit per-project permissions (`can_review`, `can_log_defects`, `can_toggle_status`) when reassigned or requested due to bottlenecks (Story #8).
- **`Activity`:** Represents an assignable translation work unit inside a project (`project_id`, `translator_id`, `activity_number`, `planned_hours`, `planned_text`, `start_date`, `end_date`, `status`). In production PostgreSQL, Sprint 3–4 added `remaining_hours_estimate`, `correction_setback_percentage`, `effective_progress`, and submission attachment metadata.
- **`DailyProgress` & `DailyWorkRecord`:** `DailyWorkRecord` persists granular two-decimal progress logs (`progress_percentage`, `pages_translated`, `hours_spent`, `log_date`, `notes`) used for cumulative progress tracking, billing exports, and SLA velocity calculation, extending the baseline `DailyProgress` (`hours_spent`, `text_produced`) model.
- **`WeeklyEstimate` (`WeeklyEstimation` in PostgreSQL):** Captures Friday translator forecasts (`remaining_hours`, `remaining_percentage`, `completed_progress`, `completed_text`) and attached review file metadata (`attachment_file_name`, `attachment_file_type`, `attachment_file_size`), driving editorial reviews and Story #15 week-over-week delay detection.
- **`Review` & `TranslationDefect`:** `Review` models high-level editorial sign-off state (`review_date`, `status`, `comments`), while `TranslationDefect` records individual categorized issues (`error_category`, `severity`, `location_reference`, `revision_comment`, `is_resolved`) that trigger Story #9 workload setbacks and Story #13 quality coaching metrics.
- **`AlertNotification`:** Stores automated and event-driven alerts (`MissingDailyLog`, `MissingWeeklyEstimation`, `RevisionCorrection`, `SLARisk`) scoped strictly to `user_id` and auto-dismissed upon task completion.
- **`TaskTransferLog` *(Sprint 6 Operational Audit Table)*:** Persisted alongside the core schema in PostgreSQL (`Program.cs`) to preserve historical translator logged hours and audit trails (`from_translator_id`, `to_translator_id`, `transferred_by_id`, `preserved_logged_hours`, `reason`) during Story #16 one-click task transfers.

---

`[PAGE BREAK — Start Section 5 on a new page]`

# 5. Project UI Design

**Public Link to Mock-ups / Wireframes Repository (Figma):** `[Insert Public Figma Link with "Anyone with the link can view" enabled]`

### Screen-to-Task Navigation Map (Virtual Windows Overview)

![EasyLang Virtual Windows & Screen-to-Task Map](./images/virtual_windows_map.png)

---

### UI Mock-ups, Live Implementation & Associated User Task Lists

> **Instructions:** Insert your **Figma wireframe/prototype screenshots** into the `[INSERT FIGMA SCREENSHOT: ...]` slots below; the matching **live website screenshots** are already attached underneath each screen.

#### Screen 1: Authentication — Login & Register (`Login.jsx`, `Register.jsx`)
- **Figma Prototype:** `[INSERT FIGMA SCREENSHOT: Login & Register]`
- **Live Website Implementation:**
  ![EasyLang Login Screen](./screenshots/ui/01_login.png)
- **User Tasks:**
  - **T1 (US2.1):** Sign in with employee initials & password or 1-click demo credentials; register a new employee account with role selection.
  - *Problem:* Without role-gated login, employees see controls outside their responsibility.

#### Screen 2: Project Manager Portal — Watchlist, KPIs & Pinned Priority Projects (`Dashboard.jsx`)
- **Figma Prototype:** `[INSERT FIGMA SCREENSHOT: PM Watchlist & Health KPIs]`
- **Live Website Implementation:**
  ![Project Manager Watchlist & KPIs](./screenshots/ui/02_pm_watchlist.png)
- **User Tasks:**
  - **T2 (US1.3):** Monitor automated SLA health KPIs (`On Track`, `At Risk`, `Delayed`), dual-layer progress bars, and search/filter projects (5 per page).
  - **T3 / T6 (US1.6):** Pin/unpin critical projects to the **Pinned Priority Projects** panel directly from the watchlist table.
  - *Problem:* Managers struggle to spot at-risk and high-priority projects across 50+ active assignments in spreadsheets.

#### Screen 3: Predictive Delay Detection Banner & Flagged Activities (`Dashboard.jsx`)
- **Figma Prototype:** `[INSERT FIGMA SCREENSHOT: Predictive Delay Detection Table]`
- **Live Website Implementation:**
  ![Predictive Delay Detection Table](./screenshots/ui/04_pm_delay_detection.png)
- **User Tasks:**
  - **T4 (US1.7):** Expand **Inspect Flagged Activities** on the Delay Risk Alert banner to filter `Already Delayed` vs. `About to be Delayed` tasks and launch 1-click Task Transfer.

#### Screen 4: Create Project & Activity Modal (`Dashboard.jsx`)
- **Figma Prototype:** `[INSERT FIGMA SCREENSHOT: Create Project Modal]`
- **Live Website Implementation:**
  ![Create New Project Modal](./screenshots/ui/03_pm_create_project.png)
- **User Tasks:**
  - **T5 (US1.1):** Create a new translation project, auto-fill complexity presets (`Low`: 14h/4h, `Medium`: 28h/7h, `High`: 42h/12h), set due date, and assign translators and Chief Editors.

#### Screen 5: Translator Availability 14-Day Matrix (`TranslatorAvailabilityView.jsx`)
- **Figma Prototype:** `[INSERT FIGMA SCREENSHOT: Translator Availability Matrix]`
- **Live Website Implementation:**
  ![Translator Availability 14-Day Matrix](./screenshots/ui/05_pm_availability.png)
- **User Tasks:**
  - **T7 (US1.4):** Inspect 14-day capacity heatmaps (`Free`, `Light`, `Optimal`, `Overloaded`, `Weekend`), check next free date, and assign work with 1 click.

#### Screen 6: Translator Mistakes & Coaching Overview (`TranslatorPerformanceView.jsx`)
- **Figma Prototype:** `[INSERT FIGMA SCREENSHOT: Translator Mistakes Overview]`
- **Live Website Implementation:**
  ![Translator Mistakes Overview](./screenshots/ui/06_pm_mistakes.png)
- **User Tasks:**
  - **T8 (US1.5):** Filter translators by mistake severity, spot translators flagged for coaching, and drill into detailed defect histories.

#### Screen 7: One-Click Task Transfer Wizard (`TaskTransferWizardModal.jsx`)
- **Figma Prototype:** `[INSERT FIGMA SCREENSHOT: Task Transfer Wizard]`
- **Live Website Implementation:**
  ![Task Transfer Wizard Modal](./screenshots/ui/07_pm_task_transfer.png)
- **User Tasks:**
  - **T9 (US1.8):** Select source translator, replacement translator filtered by capacity (`Free`/`Available`/`Busy`), and open tasks to transfer while preserving historical logged hours.

#### Screen 8: Billing & Invoicing Export (`BillingExportView.jsx`)
- **Figma Prototype:** `[INSERT FIGMA SCREENSHOT: Billing Export View]`
- **Live Website Implementation:**
  ![Billing & Invoicing Export View](./screenshots/ui/08_pm_billing_export.png)
- **User Tasks:**
  - **T10 (US1.9):** Filter billable hours by date range, inspect historical translator breakdowns, preview JSON payload, and download JSON/CSV billing exports.

#### Screen 9: Reassign Chief Editors Modal (`Dashboard.jsx`)
- **Figma Prototype:** `[INSERT FIGMA SCREENSHOT: Editor Reassignment Modal]`
- **Live Website Implementation:**
  ![Reassign Chief Editors Modal](./screenshots/ui/09_pm_reassign_editor.png)
- **User Tasks:**
  - **T16 (US1.2):** Reassign Lead or Secondary Chief Editors with real-time editor workload cards (`Overloaded` capacity indicators) and handover notes.

#### Screen 10: Translator Workspace, Live Search & Notification Alerts (`TranslatorDashboard.jsx`, `NotificationBell.jsx`)
- **Figma Prototype:** `[INSERT FIGMA SCREENSHOT: Translator Workspace]`
- **Live Website Implementation:**
  ![Translator Workspace](./screenshots/ui/10_translator_dashboard.png)
- **User Tasks:**
  - **T11 (US2.2):** Search assigned tasks in real time with typo-tolerant fuzzy matching.
  - **T17 (US4.2):** Inspect automated Missing Daily Log banners, unread Notification Bell alerts (`9+`), and striped `+15.0% Correction Setback` dual-layer progress bars.

#### Screen 11: Daily Work Log Modal (`DailyLogModal.jsx`)
- **Figma Prototype:** `[INSERT FIGMA SCREENSHOT: Daily Work Log Modal]`
- **Live Website Implementation:**
  ![Log Daily Progress Modal](./screenshots/ui/11_translator_daily_log.png)
- **User Tasks:**
  - **T12 (US2.3):** Log 2-decimal progress (`0.01%–100.00%`) with quick presets (`+5%`, `+10%`, `+15%`, `+25%`), live math preview (`35.00% + 12.50% = 47.50%`), pages, hours, and Work History tab.

#### Screen 12: Weekly Estimation & Friday Review Submission (`TranslatorProjectDetail.jsx`)
- **Figma Prototype:** `[INSERT FIGMA SCREENSHOT: Weekly Estimation Modal]`
- **Live Website Implementation:**
  ![Weekly Estimation & Review Submission Modal](./screenshots/ui/12_translator_weekly_estimation.png)
- **User Tasks:**
  - **T13 (US2.4):** Submit Friday weekly estimations (remaining hours, remaining %, completed summary notes, `.DOCX`/`.PDF` attachment), inspect historical tracking, and transition activity status to `In Review`.

#### Screen 13: Chief Editor Review Queue (`ChiefEditorDashboard.jsx`)
- **Figma Prototype:** `[INSERT FIGMA SCREENSHOT: Chief Editor Dashboard]`
- **Live Website Implementation:**
  ![Chief Editor Review Queue](./screenshots/ui/13_chief_editor_dashboard.png)
- **User Tasks:**
  - **T14 (US3.1):** View assigned and shared review queues (`7` projects per page) filtered by complexity and status, and request assistant Chief Editors.

#### Screen 14: Chief Editor Defect Logging, Status Toggles & Review Budget Modal (`ChiefEditorDashboard.jsx`)
- **Figma Prototype:** `[INSERT FIGMA SCREENSHOT: Defect Logging & Review Budget Modal]`
- **Live Website Implementation:**
  ![Chief Editor Defect Logging Modal](./screenshots/ui/14_chief_editor_defect_modal.png)
- **User Tasks:**
  - **T14 & T15 (US3.1, US3.2):** Log categorized defects (`Minor`/`Major`/`Critical`) with live Story #9 setback preview (`+10.0%`), toggle review statuses (`Revision Requested`, `In Review`, `Approved`), and budget review hours.

---

`[PAGE BREAK — Start Section 6 on a new page]`

# 6. Project Software Development Code

### Tools, Platforms, Languages & Environment
- **Frontend:** React (`19.2.8`), Vite (`8.3.0`), Tailwind CSS (`4.3.3`), JavaScript (ES Modules), HTML5/CSS3.
- **Backend:** C# / ASP.NET Core Web API (`.NET 10.0`), Entity Framework Core (`Npgsql.EntityFrameworkCore.PostgreSQL 10.0.3`), `BCrypt.Net-Next (4.2.0)`, `Microsoft.AspNetCore.Authentication.JwtBearer (10.0.12)`, `Microsoft.AspNetCore.OpenApi (10.0.12)`.
- **Database:** PostgreSQL (local port `6869` / cloud managed PostgreSQL), pgAdmin 4.
- **Development & Deployment Tools:** Visual Studio Code / Visual Studio, Git & GitHub, Docker (`backend/Dockerfile`), Render (Cloud Hosting), Python 3 (API Stress & Verification Suite).

### Architecture Pattern Justification (MVC Controllers + Layered Services + SPA)
We selected **ASP.NET Core MVC Web API Controllers** paired with a **React SPA** and **PostgreSQL** because:
1. Controllers cleanly separate HTTP routing, JWT authorization, and request DTO validation from domain logic (`AutomationsService`) and persistence (`AppDbContext`).
2. `BackgroundService` (`BackgroundAutomationWorker`) natively hosts scheduled automation jobs in the same process without extra broker infrastructure.
3. React + Tailwind CSS delivers responsive, stateful role portals that consume strongly-structured JSON REST APIs.

### Project Directory Structure

![EasyLang Project Directory Structure](./screenshots/code/00_project_structure.png)

---

### Meaningful Code Elements by User Story

- **Front-End Architecture — Role-Based Portal Routing (`frontend/src/App.jsx`):**
  - *Purpose:* Verifies stored JWT sessions via `/api/auth/me` and strictly isolates users into `TranslatorDashboard`, `ChiefEditorDashboard`, or Manager `Dashboard` based on JWT role claims.
  ![Frontend Role-Based Routing](./screenshots/code/18_frontend_react_app.png)

- **User Story #1 — Create Project & Activity:**
  - *Files:* `backend/Controllers/ProjectsController.cs` (`CreateProject`), `frontend/src/components/Dashboard.jsx` (Project Creation Modal).
  - *Business Rules:* Automatically assigns complexity-based default planned hours (`Low: 14h`, `Medium: 28h`, `High: 42h`) and review hours (`4h`, `7h`, `12h`), saves the `Project`, and provisions the primary `Activity`.
  ![User Story 1 Code](./screenshots/code/01_us1_create_project.png)

- **User Story #2 — Chief Editor Review Hours Budgeting:**
  - *Files:* `backend/Controllers/ProjectsController.cs` (`UpdateReviewMetrics`), `frontend/src/components/ChiefEditorDashboard.jsx`.
  - *Business Rules:* Authorizes Lead Chief Editor, Secondary Chief Editor, or Manager to update `ReviewHours` (returning `403 Forbid` for unassigned Chief Editors) and enforces 7-items-per-page pagination.
  ![User Story 2 Code](./screenshots/code/02_us2_review_budget.png)

- **User Story #3 — Authentication & Role-Based Navigation:**
  - *Files:* `backend/Controllers/AuthController.cs` (`Login`, `Register`, `GetCurrentUser`), `frontend/src/App.jsx`, `frontend/src/components/Sidebar.jsx`.
  - *Business Rules:* Validates credentials, issues signed `HS256` JWT tokens containing `NameIdentifier`, `Name`, and `Role` claims, and resolves user profile metadata.
  ![User Story 3 Code](./screenshots/code/03_us3_auth_login.png)

- **User Story #4 — Live Fuzzy Task Search:**
  - *Files:* `backend/Controllers/ProjectsController.cs` (`GetMyActivities`, `CalculateSearchScore`), `frontend/src/components/TranslatorDashboard.jsx`.
  - *Business Rules:* Queries translator-scoped activities and ranks results by project number, activity/project title, and Levenshtein edit distance for typo tolerance, paired with debounced frontend queries.
  ![User Story 4 Code](./screenshots/code/04_us4_fuzzy_search.png)

- **User Story #5 — Log Daily Progress (2-Decimal Precision):**
  - *Files:* `backend/Controllers/ActivitiesController.cs` (`LogDailyProgress`, `GetDailyLogs`, `DeleteDailyLog`), `frontend/src/components/DailyLogModal.jsx`.
  - *Business Rules:* Rejects non-positive entries or entries pushing cumulative progress above `100.00%` (`400 Bad Request`), persists `DailyWorkRecord`, auto-dismisses missing log alerts, and triggers Story #9/#11 recalculation.
  ![User Story 5 Code](./screenshots/code/05_us5_daily_log.png)

- **User Story #6 — Weekly Estimation & Friday Review Submission:**
  - *Files:* `backend/Controllers/ActivitiesController.cs` (`SubmitWeeklyEstimation`, `GetWeeklyEstimations`), `frontend/src/components/TranslatorProjectDetail.jsx`.
  - *Business Rules:* Persists weekly forecasts and attachment metadata in `WeeklyEstimation`, updates `Activity.Status` to `In Review`, and records `LastSubmittedAt`.
  ![User Story 6 Code](./screenshots/code/06_us6_weekly_estimation.png)

- **User Story #7 — Defect Logging & Editorial Rejection:**
  - *Files:* `backend/Controllers/ActivitiesController.cs` (`LogDefect`, `UpdateReviewStatus`, `ToggleResolveDefect`), `frontend/src/components/ChiefEditorDashboard.jsx`.
  - *Business Rules:* Records defect category/severity/location, optionally transitions status to `Revision Requested` or `Approved`, and notifies the assigned translator.
  ![User Story 7 Code](./screenshots/code/07_us7_defect_logging.png)

- **User Story #8 — Reassign / Allocate Secondary Chief Editor:**
  - *Files:* `backend/Controllers/ProjectsController.cs` (`ReassignEditor`), `Program.cs` (`ProjectEditorAccess` table), `frontend/src/components/Dashboard.jsx`.
  - *Business Rules:* Updates `SecondaryChiefEditorId` / `ChiefEditorId` with audit note and upserts explicit editor permissions in `ProjectEditorAccess`.
  ![User Story 8 Code](./screenshots/code/08_us8_reassign_editor.png)

- **User Story #9 — Dynamic Remaining Workload Recalculation:**
  - *Files:* `backend/Services/AutomationsService.cs` (`RecalculateActivityWorkloadAsync`), `backend/Controllers/ActivitiesController.cs` (`GetActivityWorkload`).
  - *Business Rules:* Sums base progress from `DailyWorkRecord`, calculates defect setback (`Critical: +20%`, `Major: +10%`, `Minor: +5%`, minimum `15%` if `Revision Requested`), computes `EffectiveProgress` and `RemainingHoursEstimate`, and syncs parent project health.
  ![User Story 9 Code](./screenshots/code/09_us9_workload_recalc.png)

- **User Story #10 — Missing Entry Automations & In-App Alerts:**
  - *Files:* `backend/Services/BackgroundAutomationWorker.cs`, `backend/Services/AutomationsService.cs` (`RunMissingLogsCheckAsync`), `backend/Controllers/AutomationsController.cs`, `frontend/src/components/NotificationBell.jsx`.
  - *Business Rules:* Runs every 15 minutes inside `BackgroundService` to identify translators missing daily or Friday logs, writes scoped `AlertNotification` records, and auto-dismisses them once entries are submitted.
  ![User Story 10 Code](./screenshots/code/10_us10_background_worker.png)

- **User Story #11 — Automated Project Health Status & Velocity Sync:**
  - *Files:* `backend/Services/AutomationsService.cs` (`SynchronizeSingleProjectStatusAsync`), `frontend/src/components/Dashboard.jsx`.
  - *Business Rules:* Compares `CalculatedVelocity` against `RequiredVelocity` to `DueDate` (incorporating Story #9 correction setbacks) and assigns `On Track`, `At Risk`, or `Delayed` plus `ProjectedDelayDays`.
  ![User Story 11 Code](./screenshots/code/11_us11_project_health.png)

- **User Story #12 — Translator Availability Overview:**
  - *Files:* `backend/Controllers/ManagementController.cs` (`GetTranslatorAvailability`), `frontend/src/components/TranslatorAvailabilityView.jsx`.
  - *Business Rules:* Aggregates active remaining hours per translator and distributes daily load across a 14-day calendar matrix (`Free`, `Light`, `Optimal`, `Overloaded`, `Weekend`).
  ![User Story 12 Code](./screenshots/code/12_us12_availability_matrix.png)

- **User Story #13 — View Translator Mistakes:**
  - *Files:* `backend/Controllers/ManagementController.cs` (`GetTranslatorMistakes`, `GetTranslatorMistakeDetails`), `frontend/src/components/TranslatorPerformanceView.jsx`.
  - *Business Rules:* Executes aggregate PostgreSQL CTE queries across `TranslationDefect` and `Activity` to calculate weighted mistake scores, severity totals, and top error categories per translator.
  ![User Story 13 Code](./screenshots/code/13_us13_translator_mistakes.png)

- **User Story #14 — Pin High-Priority Projects:**
  - *Files:* `backend/Controllers/ProjectsController.cs` (`TogglePinProject`, `GetExecutiveWatchlist`), `frontend/src/components/Dashboard.jsx`.
  - *Business Rules:* Updates `pinned` and `pinned_at` columns and orders Watchlist results with pinned projects prioritized.
  ![User Story 14 Code](./screenshots/code/14_us14_pin_project.png)

- **User Story #15 — Predictive Delay Detection (Week-over-Week Expected Hours):**
  - *Files:* `backend/Services/AutomationsService.cs` (`DetectWeeklyExpectedHoursDelaysAsync`), `backend/Controllers/AutomationsController.cs` (`GetDelayDetection`), `frontend/src/components/Dashboard.jsx`.
  - *Business Rules:* Compares recent `WeeklyEstimation` snapshots against prior weeks to flag activities whose expected remaining hours are rising or past deadline.
  ![User Story 15 Code](./screenshots/code/15_us15_delay_detection.png)

- **User Story #16 — One-Click Task Transfer Wizard:**
  - *Files:* `backend/Controllers/ManagementController.cs` (`TransferOpenTasks`, `GetTransferLogs`), `backend/Models/TaskTransferLog.cs`, `frontend/src/components/TaskTransferWizardModal.jsx`.
  - *Business Rules:* Transfers `Activity.TranslatorId` to the receiving translator while preserving prior `DailyWorkRecord` hours under the original translator and recording an immutable `TaskTransferLog`.
  ![User Story 16 Code](./screenshots/code/16_us16_task_transfer.png)

- **User Story #17 — Billing & Invoicing Export + External Feed:**
  - *Files:* `backend/Controllers/BillingController.cs` (`ExportBillingData`, `ExternalInvoiceFeed`), `frontend/src/components/BillingExportView.jsx`.
  - *Business Rules:* Aggregates billable hours by project and historical translator (preserving split hours after Story #16 transfers), exports JSON or CSV, and authenticates external accounting systems via `X-Billing-Api-Key`.
  ![User Story 17 Code](./screenshots/code/17_us17_billing_export.png)

- **REST API JSON Payload Sample (`GET /api/billing/export?format=json`):**
  - *Purpose:* Demonstrates structured JSON output returned by the ASP.NET Core backend for client billing and external accounting integrations.
  ![API JSON Response Payload](./screenshots/code/19_api_json_payload.png)

---

### Link to Working System & Launch Configuration
- **Live Working System URL:** `[Insert Deployed Render Frontend URL]` *(clicking launches the live EasyLang application)*
- **Source Repository:** `https://github.com/DamirIbatullin/IntToSoftEng3`
- **Launch & Configuration Details:**
  - **Database:** PostgreSQL 16+ configured via `ConnectionStrings:DefaultConnection` in `backend/appsettings.json` (local port `6869` or cloud connection string). Startup migrations in `backend/Program.cs` automatically create/alter Sprint 2–6 tables; `seed_data_pgadmin.sql` seeds ~80 translators, 40 projects, and ~400 activities.
  - **Backend Environment Variables:** `ConnectionStrings__DefaultConnection`, `Jwt__Key`, `Jwt__Issuer` (`EasyLangAPI`), `Jwt__Audience` (`EasyLangFrontend`), `FRONTEND_URL` (for CORS), `Billing__ApiKey` (optional, defaults to `easylang-invoice-sync-2026`), `PORT` (for Docker/Render).
  - **Backend Launch:** `cd backend && dotnet run` (default local URL: `http://localhost:5156`; Docker: `backend/Dockerfile`).
  - **Frontend Environment Variables & Launch:** `VITE_API_URL` (in `frontend/src/config.js`, defaults to `http://localhost:5156`); launch via `cd frontend && npm install && npm run dev` (local URL: `http://localhost:5173`).
  - **Test Accounts:**
    - Project Manager: `DI` / `Damir2006`
    - Translator: `MZ` / `Madi2007`
    - Chief Editors: `DD` / `Dulat2007`, `KS` / `Kausar2026`, `AS` / `Assel2026`, `AU` / `Alsu2026`

---

`[PAGE BREAK — Start Section 7 on a new page]`

# 7. Project Software Testing

### Testing Types, Tools & Platforms
We applied the following testing methodologies:
1. **Usability Testing** *(Mandatory)* — Structured task-based evaluation with representative user profiles (Translators, Chief Editors, Project Managers) measuring task completion, navigation clarity, and UI friction.
2. **Unit & Automated API/Stress Testing** *(Mandatory)* — Implemented via Python `unittest` (`tests/test_all_stories.py`) covering all 17 user stories plus Python `stress_test.py` (`urllib.request`, `concurrent.futures.ThreadPoolExecutor`) targeting `http://localhost:5156/api` on .NET 10 + PostgreSQL.
3. **Customer Acceptance Testing (QA Tests)** *(Mandatory)* — Given/When/Then acceptance criteria verified across all 17 user stories against the live UI and REST API.
4. **Integration & End-to-End Workflow Testing** *(Additional — Justified)* — Chosen because EasyLang relies on cross-role chains (Translator logs -> Friday submission -> Chief Editor defect rejection -> Story #9 workload recalculation -> Story #11 SLA sync -> Story #17 billing export) that cannot be validated in isolation.

---

### 7.1 Usability Testing (All User Tasks)

#### Task Card Template (Duplicate for every task / User Story 1–17)

| Field | Example: US1.5 — Log Daily Progress (`MZ`) |
| :--- | :--- |
| **Goal/Output** | Log a two-decimal daily progress percentage (`12.50%`) with hours and notes on an assigned activity |
| **Inputs** | Activity selection, progress percentage (`12.50`), hours spent (`3.5`), optional note |
| **Assumptions** | User is authenticated as `Translator` (`MZ`) and assigned activity has `< 87.50%` cumulative progress |
| **Steps** | 1. Log in as `MZ` (`Translator`).<br>2. Locate target project via Live Search bar.<br>3. Click **Log Work** button.<br>4. Enter `12.50%`, `3.5h`, and note.<br>5. Click **Submit Daily Log**. |
| **Success criteria** | `200 OK` persisted; cumulative progress bar and remaining hours update immediately; any missing-log alert auto-dismisses |
| **Notes** | `[Record real participant observation, time taken, and any hesitation]` |

`[REPEAT TASK CARDS FOR ALL REMAINING USER STORIES (US1.1–US1.17) BASED ON YOUR ACTUAL USABILITY TEST SESSIONS]`

#### Usability Testing Analysis Table

| User ID | Profile / Role | Category | Task | Problem Observed | Tag 1 | Tag 2 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `[Translator profile]` | Daily Logging | `[e.g., Log 0.50% progress]` | `[Real observation from user session]` | `[Tag]` | `[Tag]` |
| 2 | `[Chief Editor profile]` | Defect Review | `[e.g., Log Major defect & reject]` | `[Real observation from user session]` | `[Tag]` | `[Tag]` |
| 3 | `[PM profile]` | Resource Allocation | `[e.g., Transfer task via wizard]` | `[Real observation from user session]` | `[Tag]` | `[Tag]` |

---

### 7.2 Unit & Automated API Stress Tests

**Main Idea:** Verify business-logic calculations (Story #9 setback weights, effective progress, remaining hours), role-based access control (`401`/`403` boundaries), concurrent read/write stability, pagination math, fuzzy search, boundary validation (`<= 0%` and `> 100%` cumulative progress rejection), and full coverage across all 17 user stories.

**List of Testing Functions:**
- **`tests/test_all_stories.py` (`EasyLangAllStoriesTest` — 17 Story Unit & API Tests):**
  - `test_01_story1_projects_list_and_complexity_defaults` — Verifies project payload fields, planned hours, and complexity levels.
  - `test_02_story2_chief_editor_review_budget_and_rbac` — Verifies assigned Lead Chief Editor review updates (`200 OK`) and unassigned editor isolation (`403 Forbidden`).
  - `test_03_story3_authentication_and_me_claims` — Verifies `/auth/me` role claims and invalid credential rejection (`401`).
  - `test_04_story4_translator_live_fuzzy_search` — Verifies live search query filtering on `/projects/my-activities`.
  - `test_05_story5_daily_log_precision_and_boundaries` — Verifies 2-decimal logging (`0.25%`), `>100%` and negative rejections (`400`), and log deletion (`200`).
  - `test_06_story6_weekly_estimations_history_and_validation` — Verifies weekly estimation history retrieval and negative remaining-hours rejection (`400`).
  - `test_07_story7_defects_retrieval_and_role_guard` — Verifies defect retrieval and Translator write block (`403 Forbidden`).
  - `test_08_story8_chief_editors_and_review_details` — Verifies Chief Editor directory and project review-details endpoint.
  - `test_09_story9_dynamic_workload_recalculation` — Unit-tests `calculate_story9_workload(80%, ["Critical", "Minor"], "Revision Requested", 28h)` (`25%` setback, `55%` effective, `12.5h` remaining) and verifies `/activities/{id}/workload`.
  - `test_10_story10_automations_alerts_and_unread_count` — Verifies alert feed and unread count endpoints.
  - `test_11_story11_project_health_velocity_fields` — Verifies `healthStatus`, `calculatedVelocity`, and `requiredVelocity` sync fields.
  - `test_12_story12_translator_availability_matrix` — Verifies 14-day translator capacity aggregation.
  - `test_13_story13_translator_mistakes_overview` — Verifies SQL mistake aggregation payload.
  - `test_14_story14_executive_watchlist_and_pin_toggle` — Verifies `PATCH /projects/{id}/pin` state toggle/restore and `/projects/executive-watchlist`.
  - `test_15_story15_predictive_delay_detection` — Verifies `/automations/delay-detection?flaggedOnly=true`.
  - `test_16_story16_task_transfer_validation_and_audit_logs` — Verifies `TaskTransferLog` retrieval and same-translator validation (`400`).
  - `test_17_story17_billing_export_and_external_api_key` — Verifies Manager billing JSON export (`200`), valid `X-Billing-Api-Key` feed (`200`), and unauthenticated rejection (`401`).
- **`stress_test.py` (6 Concurrent Load & Verification Phases):**
  - `Phase 1–4`: 50 concurrent JWT logins, invalid auth `401` checks, 50 concurrent Watchlist reads (`51` projects -> `11` PM pages / `8` CE pages), and 50 concurrent fuzzy searches.
  - `Phase 5–6`: Daily work log boundary checks and 30 concurrent Chief Editor review updates.

**Unit Test Code Sample (`tests/test_all_stories.py`):**

![Unit Test Code Sample](./screenshots/tests/01_unittest_code.png)

**Unit Test Execution Result (`17/17` Passed):**

![Unit Test Terminal Result](./screenshots/tests/02_unittest_terminal.png)

**API Concurrency & Stress Test Execution Result:**

![Stress Test Terminal Result](./screenshots/tests/03_stress_test_terminal.png)

**Unit & Stress Test Analysis & Readiness Level:**
- **`tests/test_all_stories.py`:** **17 of 17 tests passed (`100%`, `0.666s`)**, confirming functional correctness, boundary validation, and RBAC enforcement across all 17 user stories.
- **`stress_test.py`:** Executed **187 total requests** with **169 successes (`90.4%`)**, **36.48 ms average latency** (`2.54 ms` min, `439.96 ms` max), and **0 errors** in Phases 1–5 (50 concurrent logins, 50 watchlist reads, 50 fuzzy searches, and daily-log boundary checks). In Phase 6, **18 of 30** concurrent Chief Editor review updates intentionally returned **`403 Forbidden`** because Story #8 enforces project-level editor ownership (blocking `DD` from editing projects assigned to `KS`, `AS`, `AU`, or `ER`).
- **System Readiness Assessment:** **Release Candidate / Ready for Production Presentation** — verified across concurrent workloads, boundary validation, and role-level authorization.

---

### 7.3 Customer Acceptance Tests (QA Tests — Given/When/Then)

| Field | **US #1: Create Project & Activity** |
| :--- | :--- |
| **Scenario** | Complexity preset auto-population and project creation |
| **Given** | The Project Manager (`DI`) opens the **Create New Project** modal |
| **When** | The user selects Complexity Level `Medium` and fills title, due date, Translator, and Lead Chief Editor |
| **Then** | Estimated hours auto-populate to `28 h` (review `7 h`), and submitting saves both `Project` and its primary `Activity` |

| Field | **US #2: Chief Editor Review Hours Budgeting** |
| :--- | :--- |
| **Scenario** | Assigned Chief Editor updates review hours |
| **Given** | Chief Editor `DD` is logged in and opens an assigned project (`#4595`) in the Review Queue |
| **When** | `DD` updates review hours in the **Review Hours Budget & Submissions** tab |
| **Then** | `PUT /api/projects/{id}/review` returns `200 OK` and updates `review_hours` in PostgreSQL |

| Field | **US #3: Authentication & Role-Based Navigation** |
| :--- | :--- |
| **Scenario** | Role-isolated login and redirection |
| **Given** | The user is on the EasyLang Login page with valid Translator (`MZ`) credentials |
| **When** | The user submits initials `MZ` and password `Madi2007` |
| **And/Or** | `POST /api/auth/login` returns a valid JWT Bearer token with role `Translator` |
| **Then** | The user is redirected exclusively to `TranslatorDashboard` and cannot access PM or Chief Editor portals |

| Field | **US #4: Live Fuzzy Task Search** |
| :--- | :--- |
| **Scenario** | Search assigned tasks with partial or misspelled query |
| **Given** | Translator `MZ` is on the Translator Workspace with 6 assigned projects |
| **When** | `MZ` types a project number (`2438`) or partial/slightly misspelled title into the Live Search bar |
| **Then** | `GET /api/projects/my-activities?search=...` ranks matching tasks via Levenshtein scoring and updates the list immediately |

| Field | **US #5: Log Daily Progress** |
| :--- | :--- |
| **Scenario** | Reject cumulative progress exceeding 100.00% |
| **Given** | The Translator is logged in and has an activity at `90.00%` cumulative progress |
| **When** | The Translator attempts to log `15.00%` daily progress |
| **Then** | The system rejects the request with `400 Bad Request` and displays a validation error without modifying `DailyWorkRecord` |

| Field | **US #6: Weekly Estimation & Friday Review Submission** |
| :--- | :--- |
| **Scenario** | Submit Friday estimation with document attachment |
| **Given** | Translator `MZ` opens the Story #6 modal for `#2438-5` |
| **When** | `MZ` enters remaining hours (`21`), attaches a `.DOCX` file, checks **Submit for Friday Editorial Review**, and submits |
| **Then** | A `WeeklyEstimation` row is saved, activity status transitions to `In Review`, and any `MissingWeeklyEstimation` alert auto-dismisses |

| Field | **US #7: Defect Logging & Editorial Rejection** |
| :--- | :--- |
| **Scenario** | Log Major defect and send task back for revision |
| **Given** | Chief Editor `DD` opens the **Story #7: Defect Logging & Status Toggles** modal for an assigned project |
| **When** | `DD` selects category `Terminology`, severity `Major`, enters a revision comment, and clicks **Log Mistake & Send Back** |
| **Then** | `TranslationDefect` is saved, status becomes `Revision Requested`, and the translator receives an in-app correction alert |

| Field | **US #8: Reassign / Allocate Secondary Chief Editor** |
| :--- | :--- |
| **Scenario** | Share review workload with a Secondary Chief Editor |
| **Given** | Project Manager `DI` opens the **Reassign Chief Editors** modal for `#2308` |
| **When** | `DI` selects a Secondary Chief Editor and saves with a handover note |
| **Then** | `Project.SecondaryChiefEditorId` and `ProjectEditorAccess` are updated, granting the secondary editor review and defect permissions |

| Field | **US #9: Dynamic Remaining Workload Recalculation** |
| :--- | :--- |
| **Scenario** | Automatic correction setback on Critical defect |
| **Given** | An activity has `60.00%` base logged progress and `0` open defects |
| **When** | A Chief Editor logs a `Critical` defect and sets status to `Revision Requested` |
| **Then** | `AutomationsService` applies a `+20.00%` setback, reducing `EffectiveProgress` to `40.00%` and increasing remaining workload to `60.00%` |

| Field | **US #10: Missing Entry Automations & Notification Bell** |
| :--- | :--- |
| **Scenario** | Auto-dismiss alert upon daily log submission |
| **Given** | Translator `MZ` has an active `MissingDailyLog` alert in `NotificationBell` |
| **When** | `MZ` submits a valid daily work log on that activity |
| **Then** | `ActivitiesController` marks the matching `AlertNotification` as `is_dismissed = true` and the unread badge updates |

| Field | **US #11: Automated Project Health Status & Velocity Sync** |
| :--- | :--- |
| **Scenario** | Recalculate SLA health against target due date |
| **Given** | Manager `DI` clicks **Run Automations** (or `BackgroundAutomationWorker` runs its 15-minute cycle) |
| **When** | `AutomationsService` compares `CalculatedVelocity` vs. `RequiredVelocity` toward `DueDate` |
| **Then** | Each project's `health_status` (`On Track`, `At Risk`, `Delayed`) and Watchlist KPI cards update automatically |

| Field | **US #12: Translator Availability Overview** |
| :--- | :--- |
| **Scenario** | Inspect 14-day capacity matrix |
| **Given** | Manager `DI` navigates to **Translator Availability** in the Sidebar |
| **When** | `GET /api/management/translator-availability?days=14` completes |
| **Then** | The 14-day matrix renders `Free`, `Light`, `Optimal`, and `Overloaded` cells for all 81 translators |

| Field | **US #13: View Translator Mistakes** |
| :--- | :--- |
| **Scenario** | Identify translators flagged for coaching |
| **Given** | Manager `DI` navigates to **Translator Mistakes** in the Sidebar |
| **When** | `GET /api/management/translator-mistakes` returns aggregated SQL defect statistics |
| **Then** | Translators with `Critical` or recurring defects appear with `Coaching Flagged` badges and severity counts |

| Field | **US #14: Pin High-Priority Projects** |
| :--- | :--- |
| **Scenario** | Pin critical project to Watchlist priority section |
| **Given** | Manager `DI` views the **Project Watchlist** table |
| **When** | `DI` clicks the pin button on a project row |
| **Then** | `PATCH /api/projects/{id}/pin` persists `pinned = true`, moving the project into **Pinned Priority Projects** |

| Field | **US #15: Predictive Delay Detection** |
| :--- | :--- |
| **Scenario** | Inspect flagged rising-hours and overdue activities |
| **Given** | The **Delay Risk Alert** banner displays `163 Flagged Activity(s)` on the Manager Portal |
| **When** | `DI` clicks **Inspect Flagged Activities** and filters by `Already Delayed` or `About to be Delayed` |
| **Then** | The table displays delayed/at-risk activities with remaining hours, due dates, and 1-click **Transfer Task** actions |

| Field | **US #16: One-Click Task Transfer Wizard** |
| :--- | :--- |
| **Scenario** | Transfer open task while preserving logged hours |
| **Given** | Translator A has an open activity with `20.48h` logged in `DailyWorkRecord` |
| **When** | Manager `DI` opens **Task Transfer Wizard**, selects Translator A, selects a `Free` replacement translator, and confirms transfer |
| **Then** | Activity ownership moves to the replacement translator, Translator A's `20.48h` remains preserved for billing, and a `TaskTransferLog` row is written |

| Field | **US #17: Billing & Invoicing Export** |
| :--- | :--- |
| **Scenario** | Machine-to-machine external invoice feed authentication |
| **Given** | An external invoicing system sends `GET /api/billing/external-invoice-feed?format=json` |
| **When** | The request includes a valid `X-Billing-Api-Key` header |
| **Then** | The API returns `200 OK` with project-level and translator-level billable hour breakdowns (or `401 Unauthorized` without a key/token) |

*(Visual UI evidence for all QA scenarios is provided in Section 5 Figures `01_login.png` – `14_chief_editor_defect_modal.png` and Section 7.2 Figures `02_unittest_terminal.png` – `03_stress_test_terminal.png`.)*

---

### Testing Results Analysis & Quality Adequacy
- **Automated Coverage:** All 17 user stories passed functional and boundary checks in `tests/test_all_stories.py` (`17/17 OK` in `0.666s`), while `stress_test.py` validated 50-thread concurrency at `36.48 ms` average latency with zero errors on open/authorized endpoints and confirmed strict `403` RBAC isolation in Phase 6.
- **Usability Process Note:** Complete Section 7.1 with real participant observations from Translator, Chief Editor, and Project Manager profile testers prior to final PDF submission.

---

`[PAGE BREAK — Start Section 8 on a new page]`

# 8. Project Software Maintenance Plan

This section outlines the planned maintenance, operational improvements, and prospective next-release roadmap for EasyLang.

| # | Problem / Activity | Solution | Expected Results |
| :--- | :--- | :--- | :--- |
| **1** | **Physical File Storage & Virus/Format Validation for Weekly Submissions (Story #6):** Currently `WeeklyEstimation` persists attachment metadata (`attachment_file_name`, `attachment_file_type`, `attachment_file_size`) rather than storing binary `.DOCX`/`.PDF` files in dedicated object storage. | Integrate cloud object storage (AWS S3 / Cloudflare R2 / Azure Blob Storage) with signed upload/download URLs, MIME-type validation, and an inline PDF/DOCX previewer in the Chief Editor review modal. | - Chief Editors can download and inspect actual translated documents inside EasyLang without switching to email.<br>- 100% traceable file versioning per Friday submission. |
| **2** | **Automated CI/CD & Full-Stack C#/Playwright Regression Pipeline:** Currently verification runs manually via `tests/test_all_stories.py` and `stress_test.py` without automated PR gates or browser E2E checks. | Add an `xUnit` test project for `AutomationsService`, `BillingController`, and `ManagementController`, a `Vitest` + Playwright E2E suite for React role portals, and a GitHub Actions workflow gating Render deployments. | - Regression defects caught automatically in `< 3 minutes` prior to merge.<br>- Zero-downtime automated deployments with >85% backend service code coverage. |
| **3** | **External Notifications (Email / Slack / Telegram) & Multi-Language Localization:** Currently missing-log and SLA delay alerts (`Story #10`, `#11`, `#15`) are only visible inside the in-app `NotificationBell`. | Add an outbound notification dispatcher service (SMTP / Slack Webhook / Telegram Bot API) with configurable user preferences and i18n UI localization (`EN`, `RU`, `KK`). | - Overdue log response time reduced by `> 50%` via proactive off-platform reminders.<br>- Expanded usability for international translation teams. |
| **4** | **Prospective AI-Assisted Quality & Velocity Forecasting:** Historical `TranslationDefect` and `DailyWorkRecord` datasets allow predictive quality insights beyond rule-based thresholds. | Train/integrate lightweight statistical or LLM-assisted defect clustering and translator-to-project complexity matching (`Story #12` + `#13` synergy) to recommend optimal translator assignment during Project Creation. | - Fewer `Revision Requested` cycles (`-20%` projected rework).<br>- Data-driven capacity planning for Department Managers. |
