# Digital HR Management System

A frontend-only graduation project for demonstrating public hiring pages and HR workflows across a multi-company platform. It is built with HTML, CSS, and vanilla JavaScript; it does not connect to a backend or database.

## Application areas

Portal numbering:

- 01 — Super Admin
- 02 — Companies
- 03 — Employer
- 04 — Job Seeker
- 05 — Public Website
- 06 — Employee

### Public Website

- Bilingual informational pages, careers, vacancy search/details, FAQ, and legal pages.
- Client-side contact form and links into the Job Seeker application flow.

### Super Admin Portal

- Dashboard totals are derived from browser-local companies, vacancies, subscriptions, invoices, platform users, and audit records; Job Seeker totals come from the separate global demo account store.
- Company directory supports schema-backed add/edit, search, status filtering, detail inspection, and subscription summaries. Registration review updates only the documented `CompanyStatus` field.
- Platform plans, subscriptions, and invoices support local record management; platform audit is read-only, and company usage shows employee and branch counts by selected company.
- Platform user records expose only documented non-secret fields. Password hashes and authentication secrets are never displayed or stored.

### Employer Portal

- Company-scoped dashboard, profile, departments, positions, branches, employees, schedules, attendance, leave, payroll, contracts, recruitment, projects, training, notifications, and audit modules.
- Database modules render schema-defined fields and validate tenant-scoped records and documented foreign-key references.
- The Company Settings page contains frontend-only preferences; it does not represent documented database fields.

### Employee Portal

- Separate employee self-service navigation for dashboard, attendance, leave, payroll, profile and contract, projects and training, and notifications.
- Uses an isolated mock context for company 1 and employee 1; it does not reuse Job Seeker identity.
- Company and employee scoping are demonstrations only and do not provide real backend authorization.
- Leave submission, payroll, attendance, GPS, projects, training, and notifications retain the documented frontend limitations.

### Job Seeker Portal

- Demo registration/sign-in, dashboard, profile, saved vacancies, CV metadata, application submission, and application history.
- One browser-local Job Seeker account can apply to vacancies across companies. Its mapping to the database `Candidates` entity is not established by the documentation and is intentionally not simulated.

## Technology

- HTML5, CSS3, and vanilla JavaScript.
- Browser APIs: DOM, Fetch, `localStorage`, `Intl`, native dialogs.
- JSON fixtures for mock database schema and seed records, plus feature-specific presentation data.
- No frontend framework, package manifest, dependency installation, build system, or project server script.

## Run locally

Serve the repository root with any installed static HTTP server. An HTTP origin is recommended because the application fetches HTML fragments and JSON fixtures.

For example, if Python is installed:

```powershell
python -m http.server 8000
```

Open `http://localhost:8000/` for the Public Website or `http://localhost:8000/dashboard.html#dashboard` for the portal shell. Python is not bundled with the project; no `npm` command is defined.

## Languages and layout

English and Arabic are supported. Language switching updates page direction for LTR/RTL layouts; shared and page-specific CSS provide responsive layouts.

## Architecture and demo data

- `index.html` is the Public Website entry point. `dashboard.html` hosts the portal shell and routed templates.
- `config/routes.js`, `assets/js/router.js`, and `components/layout/appShell.js` define and render navigation.
- Shared components are in `components/`; page modules are in `pages/`; frontend services are in `services/`.
- `mock/database/schema.json` and `mock/database/seed.json` contain the schema-shaped demo manifest and fixture. `services/databaseDemoService.js` provides browser-local access, tenant scoping, and relationship checks.
- Feature-specific fixtures remain in `mock/`. Some legacy demo preferences and Job Seeker data use separate localStorage stores.
- English and Arabic messages are in `i18n/en/` and `i18n/ar/`; styles are in `assets/css/`.
- The default Employer workspace uses the configured demo company. Platform views can inspect the seeded companies; Employer queries use the configured `CompanyID`.

## Limitations

- There is no backend, SQL Server connection, API integration, or shared persistence.
- Authentication is demo-only; passwords are not stored or verified.
- Super Admin routes are hidden and guarded unless `window.HRAuthContext.getCurrentUser()` returns an authenticated user with a positive `PlatformUserID`, `IsActive: true`, and `PlatformRole: "Super Admin"`. No such provider is included in this demo, so Super Admin pages default to denied. This frontend-only check is not production security; the Backend must independently enforce authorization on every Super Admin API endpoint.
- CV binaries are not uploaded or persisted; only file metadata is kept.
- Applications, company decisions, and HR operations use browser-local demo data and are not delivered to employers or persisted centrally.
- The global Job Seeker account and company-scoped `Candidates` entity have no confirmed documented mapping.
- Rejection reasons are not collected because no corresponding field is documented for `Companies`.
- Generic database modules demonstrate schema-shaped CRUD, not complete production workflows. Recruitment Administration, Projects, and Training still need workflow-level completion; Company Settings are frontend-only preferences.
- Production authentication, authorization, file storage, API contracts, business rules, and database integration require separate implementation through the agreed service/API boundary.

## Database reference

The source document is [docs/شرح قاعدة البيانات الجديد.pdf](docs/شرح%20قاعدة%20البيانات%20الجديد.pdf). It describes the multi-company and platform scope approved for frontend alignment. The candidate-account relationship remains unresolved; confirm it with the database owner before implementing an integration. The older `docs/NBD_HR_Database_and_UI_Handoff_AR_EN (3).pdf` is historical.

See [HANDOFF.md](./HANDOFF.md) for implementation and integration notes.

## Project structure

```text
.
├── assets/
│   ├── css/
│   └── js/
├── components/
│   ├── data-table/
│   ├── feedback/
│   ├── filters/
│   ├── forms/
│   └── layout/
├── config/
├── docs/
├── i18n/
│   ├── ar/
│   └── en/
├── mock/
│   ├── attendance/
│   ├── database/
│   ├── employees/
│   ├── employer/
│   ├── leave/
│   ├── payroll/
│   ├── projects/
│   ├── recruitment/
│   ├── schedules/
│   ├── super-admin/
│   ├── training/
│   └── users/
├── pages/
│   ├── employer/
│   ├── job-seeker/
│   ├── public/
│   ├── super-admin/
│   └── databaseModule.js
├── services/
├── utils/
├── dashboard.html
└── index.html
```
