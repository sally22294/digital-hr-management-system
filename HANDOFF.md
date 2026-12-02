# Developer Handoff

## Completed frontend scope

- Portal numbering: 01 Super Admin, 02 Companies, 03 Employer, 04 Job Seeker, 05 Public Website, 06 Employee.

- **Public Website:** bilingual informational pages, careers, vacancy search/details, and a client-side contact form.
- **Super Admin Portal:** data-derived dashboard, company directory with add/edit/detail views and subscription summaries, company status review, schema-driven plans/subscriptions/invoices, non-secret platform user management, read-only platform audit, and company usage summaries.
- **Employer Portal:** company-scoped dashboard and modules for company data, organization, workforce, schedules, attendance, leave, payroll, recruitment, contracts, projects, training, notifications, and audit.
- **Job Seeker Portal:** one demo account can manage a profile and CV metadata, save vacancies, apply, and review applications across companies.
- **Employee Portal:** separate mock self-service pages for employee dashboard, attendance, leave, payroll, profile/contract, projects/training, and notifications. The demo context is employee 1 in company 1 and is not linked to Job Seeker identity or real authorization.

The database modules are generic schema-backed CRUD demonstrations, not full production workflows. Recruitment Administration, Projects, and Training still need workflow-level completion. Company Settings are browser-local frontend preferences, not documented database fields.

## Shared architecture

- `index.html` starts the Public Website; `dashboard.html` hosts the portal shell and routed templates.
- `config/routes.js`, `assets/js/router.js`, and `components/layout/appShell.js` define and render routes and navigation.
- Shared UI components live in `components/`; page modules live in `pages/`; frontend services live in `services/`.
- `mock/database/schema.json` describes the frontend schema manifest; `mock/database/seed.json` contains browser-local demo rows. `services/databaseDemoService.js` loads them, scopes company records by `CompanyID`, checks documented foreign keys, and provides local CRUD.
- Super Admin company review and dashboard summaries use the same local `Companies` records. Dashboard metrics read the corresponding fixture entities; Job Seeker totals use the separate global demo-account store. Employer dashboard aggregates records scoped to `HRConfig.defaultDemoCompanyId`.
- English/Arabic strings are in `i18n/en/` and `i18n/ar/`; styling is in `assets/css/`.

## Database alignment and tenancy

- The source of truth is [docs/شرح قاعدة البيانات الجديد.pdf](docs/شرح%20قاعدة%20البيانات%20الجديد.pdf). The supplied approval confirmed the multi-company and platform scope for frontend alignment; the database document itself was not modified.
- Company-scoped records in the demo service use documented `CompanyID` and same-company foreign-key references. The default Employer context points to the seeded demo company; Super Admin can inspect the multi-company fixture.
- A Job Seeker has one global demo account and can apply across companies. The documentation does not define a relationship between that account and company-scoped `Candidates`; no mapping is fabricated. Confirm the relationship with the database owner before integrating candidate data.
- `Users` remains excluded from browser storage. `PlatformUsers` can store only non-sensitive documented fields; the sensitive `PasswordHash` field is omitted and rejected by the demo service. Audit entities are read-only.
- Approval/rejection updates `Companies.CompanyStatus` only. A rejection reason is not collected because no corresponding field is documented.
- Do not infer database nullability, enumerations, defaults, or API contracts from the UI or mock fixtures where the source document does not specify them.

## Browser-local behavior and limitations

- Schema-shaped entity rows, company status decisions, candidate profiles, saved vacancies, applications, and feature preferences are stored locally in the current browser profile. Clearing site data removes them.
- Super Admin company/vacancy statistics use the local database fixture. The Job Seeker count is read separately from the global demo-account store; it is not a count from a documented database entity.
- Platform dashboard demo credentials: Super Admin `superadmin` / `V9!rQ2#kLm7@zP4$xN8`; non-admin Employer `employer` / `EmployerDemo!2026`. Use the top-right user menu to open Sign In / Switch Account or Sign Out. The Super Admin sees all current portals; Employer sees the other existing portals, while the Super Admin portal and all its routes remain hidden/guarded.
- Platform demo credentials and signing code ship to the browser. The password is not stored in localStorage; a signed, expiring session record is persisted, and role data comes from the fixed demo account registry rather than session fields. The positive `PlatformUserID` used by the guard is a synthetic session identifier, not a seeded database user. This only detects simple edits and is not tamper-proof or production authentication. Job Seeker login remains a separate mock flow, with no connection to platform sessions; its password is neither stored nor verified.
- The Super Admin guard requires `window.HRAuthContext.getCurrentUser()` to return `isAuthenticated: true`, a positive `PlatformUserID`, `IsActive: true`, `IsLocked: false`, and exact `PlatformRole: "Super Admin"`. Missing, invalid, expired, or unverifiable sessions are denied. The guard remains frontend-only and is not backend authorization.
- CV files are not uploaded or persisted; only permitted metadata is retained.
- Applications are not delivered to companies. Leave, payroll, recruitment, projects, and training are not complete production workflows.
- Employer attendance, schedule/branch assignments, evaluations, shortfalls, leave requests/balances, and payroll records are view-only where the approved document requires backend procedures. Work-schedule flex rules and shifts remain deferred; employer-side deletion is limited to the documented role-assignment links.
- No backend, database connection, SQL access, or API endpoints are implemented. The schema manifest is a frontend representation and should be checked against the approved document before backend integration, especially where the document is unclear.

## Future integration

Before production, replace the frontend demo credential registry/session proof with Backend authentication: securely verify password hashes, establish and validate secure sessions, supply trusted current-user identity and role data, enforce active/locked status, and authorize every Super Admin API endpoint on the server. Never rely on the client-side route guard for real authorization. Confirm the final schema details, candidate-account relationship, requiredness/constraints, business rules, and API contract with the database owner and stakeholders. Integrate through the agreed frontend service/API boundary; the browser must not access SQL Server directly. Backend tenant enforcement, validation, file storage, application delivery, and complete HR workflows are separate work.
