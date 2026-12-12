# EasyLang — Final Project Defense Speech & Video Assembly Guide

> **Deck File:** [`EasyLang_Defense_Presentation.pptx`](./EasyLang_Defense_Presentation.pptx) (8 slides, 16:9 widescreen, speaker notes embedded on every slide)  
> **Target Presentation Time:** **~2 minutes** (`2:00` – `2:05` at a natural pace of ~145 words/min; total spoken script = **296 words**)  
> **Before Recording:** Open Slide 1 in PowerPoint and replace `[Insert #]`, `[Insert Group]`, and `[Full Name 1–4 — Role]` with your real Project #, Practice Group #, and team names/roles.

---

## Part A: Slide-by-Slide Timed Defense Speech (~2 Minutes)

### Slide 1 — Title (`0:00 – 0:10` | 22 words)
> **On Screen:** *EasyLang: Translation Activity Monitoring, Editorial Review & Resource Management System*
>
> "Hello! Today we present **EasyLang**—our full-stack Translation Activity Monitoring, Editorial Review, and Resource Management System built for modern translation agencies."

---

### Slide 2 — Purpose & Problem Statement (`0:10 – 0:26` | 40 words)
> **On Screen:** *System Purpose + 4 Key Problems Solved*  
> **[Click → Slide 2]**
>
> "The purpose of EasyLang is to unify translation tracking, editorial QA, and resource management in one platform. Agencies managing over 40 projects and 80 translators in spreadsheets miss daily delays, lose visibility into defect rework, and risk losing billable hours during task transfers."

---

### Slide 3 — Our Solution & Core Portals (`0:26 – 0:44` | 42 words)
> **On Screen:** *4 Solution Pillars + Live PM Watchlist & Delay Detection UI Previews*  
> **[Click → Slide 3]**
>
> "Our solution delivers three role-isolated workspaces plus a background automation engine. Translators get fuzzy search and decimal daily logs; Chief Editors manage review budgets and defect rejections; and Project Managers gain an automated SLA Watchlist, 14-day availability matrix, task transfer, and billing export."

---

### Slide 4 — Use Case Diagram (`0:44 – 1:02` | 42 words)
> **On Screen:** *UML Use Case Diagram (5 Actors, 17 User Stories)*  
> **[Click → Slide 4]**
>
> "Our Use Case diagram maps 17 user stories across five actors: Translator, Chief Editor, Project Manager, our 15-minute Background Worker, and External Invoicing. Every role authenticates via JWT role-based access, while daily logs and defects automatically trigger workload recalculations and SLA updates."

---

### Slide 5 — Models Used (`1:02 – 1:20` | 42 words)
> **On Screen:** *SDLC Process Model, 3-Tier Architecture & Quantitative Algorithms*  
> **[Click → Slide 5]**
>
> "We built EasyLang using an Iterative Agile model across six sprints and a 3-tier React, ASP.NET Core, and PostgreSQL architecture. Inside our backend services, four quantitative models drive automation: dynamic defect setbacks, weighted SLA velocity, week-over-week delay detection, and Levenshtein fuzzy search."

---

### Slide 6 — Entity-Relationship Diagram (`1:20 – 1:36` | 38 words)
> **On Screen:** *9-Table PostgreSQL ERD via Entity Framework Core*  
> **[Click → Slide 6]**
>
> "Our Entity-Relationship Diagram spans nine PostgreSQL tables managed via Entity Framework Core. Employee, Project, and Activity form the core hierarchy, extended by DailyWorkRecord, WeeklyEstimation, TranslationDefect, AlertNotification, ProjectEditorAccess for shared reviews, and TaskTransferLog for billing integrity."

---

### Slide 7 — Algorithm of User Actions (`1:36 – 1:54` | 42 words)
> **On Screen:** *Closed-Loop Flowchart (Auth → Daily Log → QA Defect Loop → Automation & Billing)*  
> **[Click → Slide 7]**
>
> "Here is the complete algorithm of user actions. After role login, a manager creates a project and assigns a translator who searches tasks, logs decimal progress, and submits Friday estimates. If the Chief Editor logs defects, Story #9 applies a correction setback and loops work back until approval and billing export."

---

### Slide 8 — Verification & Live Demo Bridge (`1:54 – 2:05` | 28 words)
> **On Screen:** *17/17 Passing Tests · 31.58 ms Avg Latency · Live Demo Transition*  
> **[Click → Slide 8]**
>
> "All 17 user stories pass automated verification in under a second, averaging 31.6 milliseconds under concurrent stress. Now let's switch to the live EasyLang application to demonstrate every workflow in action."

---

## Part B: Teleprompter Script (Continuous Plain Text for One-Take Recording)

> **[Slide 1 — 0:00]** Hello! Today we present EasyLang—our full-stack Translation Activity Monitoring, Editorial Review, and Resource Management System built for modern translation agencies.
>
> **[Slide 2 — 0:10]** The purpose of EasyLang is to unify translation tracking, editorial QA, and resource management in one platform. Agencies managing over 40 projects and 80 translators in spreadsheets miss daily delays, lose visibility into defect rework, and risk losing billable hours during task transfers.
>
> **[Slide 3 — 0:26]** Our solution delivers three role-isolated workspaces plus a background automation engine. Translators get fuzzy search and decimal daily logs; Chief Editors manage review budgets and defect rejections; and Project Managers gain an automated SLA Watchlist, 14-day availability matrix, task transfer, and billing export.
>
> **[Slide 4 — 0:44]** Our Use Case diagram maps 17 user stories across five actors: Translator, Chief Editor, Project Manager, our 15-minute Background Worker, and External Invoicing. Every role authenticates via JWT role-based access, while daily logs and defects automatically trigger workload recalculations and SLA updates.
>
> **[Slide 5 — 1:02]** We built EasyLang using an Iterative Agile model across six sprints and a 3-tier React, ASP.NET Core, and PostgreSQL architecture. Inside our backend services, four quantitative models drive automation: dynamic defect setbacks, weighted SLA velocity, week-over-week delay detection, and Levenshtein fuzzy search.
>
> **[Slide 6 — 1:20]** Our Entity-Relationship Diagram spans nine PostgreSQL tables managed via Entity Framework Core. Employee, Project, and Activity form the core hierarchy, extended by DailyWorkRecord, WeeklyEstimation, TranslationDefect, AlertNotification, ProjectEditorAccess for shared reviews, and TaskTransferLog for billing integrity.
>
> **[Slide 7 — 1:36]** Here is the complete algorithm of user actions. After role login, a manager creates a project and assigns a translator who searches tasks, logs decimal progress, and submits Friday estimates. If the Chief Editor logs defects, Story #9 applies a correction setback and loops work back until approval and billing export.
>
> **[Slide 8 — 1:54]** All 17 user stories pass automated verification in under a second, averaging 31.6 milliseconds under concurrent stress. Now let's switch to the live EasyLang application to demonstrate every workflow in action.

---

## Part C: Full ≤15-Minute Defense Video Structure (3 Required Parts)

Keep the complete edited video between **11 and 14 minutes** so it stays safely under the strict **15:00 cutoff**:

| Order | Video Section | Suggested Duration | What to Show |
| :--- | :--- | :--- | :--- |
| **1st** | **Part I — System Presentation & Live App Demo** | **~5:30 – 6:30**<br>*(2:00 slides + 3:30–4:30 live app)* | 1. **Slides 1–8** using the 2-minute speech above.<br>2. **Live Demo — Translator (`MZ` / `Madi2007`):** Live fuzzy search (typo tolerance), 2-decimal daily log, `NotificationBell` auto-dismiss, Friday weekly estimation.<br>3. **Live Demo — Chief Editor (`DD` / `Dulat2007`):** Review hours budget, log a `Critical`/`Major` defect & set `Revision Requested` -> show Story #9 dual-layer setback bar updating.<br>4. **Live Demo — Project Manager (`DI` / `Damir2006`):** Create project, Watchlist SLA health (`On Track`/`At Risk`/`Delayed`), Pin to Executive Watchlist, Delay Detection banner, 14-Day Availability Matrix, Mistakes Overview, 1-click Task Transfer, and JSON/CSV Billing Export. |
| **2nd** | **Part II — Testing Demonstration & Analysis** | **~3:30 – 4:00** | 1. **Usability Testing Clip:** Your recorded usability test session showing real users completing tasks with task cards and friction notes.<br>2. **Automated Story & Stress Tests:** Show [`docs/screenshots/tests/02_unittest_terminal.png`](../screenshots/tests/02_unittest_terminal.png) (`17/17` tests in `tests/test_all_stories.py` passing in `0.666s`) and [`docs/screenshots/tests/03_stress_test_terminal.png`](../screenshots/tests/03_stress_test_terminal.png) (`187` concurrent requests in `stress_test.py` at `31.58 ms` avg latency; note that Phase 6's `403` responses verify Chief Editor RBAC scoping on unassigned projects). |
| **3rd** | **Part III — Back Scenes (Implementation)** | **~2:30 – 3:00** | Your recorded backstage video highlighting team roles, Figma UI design evolution, GitHub commits/PRs, coding sprints (`backend/` & `frontend/`), and future maintenance plans. |

---

## Part D: Ready-to-Paste YouTube Title & Description (Requirement #3)

### YouTube Video Title
```text
Project [Insert Project #] – EasyLang – [Insert Practice Group #, e.g., 03P]
```

### YouTube Video Description (Fill in Team Names & Roles)
```text
Project [#] – EasyLang: Translation Activity Monitoring, Editorial Review & Resource Management System (Group [Insert Group #])

Brief Project Description:
EasyLang is a full-stack web platform built to automate translation agency workflows across Translators, Chief Editors, and Project/Department Managers. It replaces manual spreadsheet tracking with role-isolated workspaces, real-time 2-decimal progress logging, structured QA defect workflows, automated workload/SLA calculations, and auditable billing exports.

Main Features:
- Role-Based Authentication & Portals (Translator, Chief Editor, Project/Department Manager)
- Translator Workspace: Typo-tolerant live Levenshtein task search, 0.01% precision daily progress logging, Friday weekly estimations with deliverable file metadata, and missing-entry NotificationBell alerts
- Chief Editor Portal: Review hour budgeting, categorized defect logging (Minor/Major/Critical), review status toggles (Revision Requested / In Review / Approved), and secondary assistant editor permissions (ProjectEditorAccess)
- Project Manager & Executive Suite: Automated SLA health synchronization (On Track / At Risk / Delayed), Pinned Executive Watchlist, 14-day Translator Availability capacity matrix, Translator Mistakes & Coaching overview, week-over-week Predictive Delay Detection, One-Click Task Transfer Wizard preserving logged hours, and JSON/CSV Billing Export + external invoice feed API
- Background Automation Worker: Runs periodic checks every 15 minutes for missing logs, SLA velocity, and delay detection

Main Technologies Used:
- Frontend: React 19, Vite 8, Tailwind CSS v4, JavaScript (ES Modules)
- Backend: C# / ASP.NET Core 10 Web API, Entity Framework Core, BackgroundService Worker
- Database: PostgreSQL 16+ (Npgsql)
- Security & Verification: JWT Bearer (HS256), BCrypt.Net-Next, X-Billing-Api-Key, Docker, Python unittest & concurrent API stress suite

Team Members & Roles:
- [Full Name 1] — [Role, e.g., Project Manager / Backend Lead]
- [Full Name 2] — [Role, e.g., Frontend Lead / UI-UX Designer]
- [Full Name 3] — [Role, e.g., QA / Testing & Automation Lead]
- [Full Name 4] — [Role, e.g., Full-Stack Developer / Database & Deployment]

Source Repository: https://github.com/DamirIbatullin/IntToSoftEng3
```
