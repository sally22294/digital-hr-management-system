# Developer Handoff

## Completed frontend scope

The project is a frontend-only demonstration built with HTML, CSS, and vanilla JavaScript. The four areas currently represented are:

- **Public Website:** bilingual informational pages, careers, sample vacancy search/details, and a client-side-only contact form.
- **Super Admin Portal:** demo dashboard and company directory, plus registration request review with local approval/rejection decisions.
- **Employer Portal:** one demo company workspace with profile/settings, departments, positions, branches, employees, schedules, attendance, evaluations, leave, and payroll overview/editor.
- **Job Seeker Portal:** demo registration/sign-in, dashboard, profile, CV metadata, saved vacancies, application submission, and application history.

Recruitment Administration, Projects, and Training are deferred and shown as coming soon or otherwise not implemented.

## Shared architecture

- `index.html` starts the public site; `dashboard.html` contains the portal shell and routed templates.
- `config/routes.js` defines portal and child routes. `assets/js/router.js` renders the selected view and `components/layout/appShell.js` builds shared portal navigation.
- Shared UI components are in `components/` (layout, forms, filters, data tables, and feedback).
- Domain-specific browser services are in `services/`; fictional seed data is in `mock/`.
- English and Arabic translations are in `i18n/en/` and `i18n/ar/`. CSS is in `assets/css/`.
- Services currently read mock JSON and persist selected demo records in browser `localStorage`; page scripts call those services rather than connecting to a backend.

## Data and multi-company decisions

- Treat the current Employer workspace and its HR records as one demo company. Do not infer a production tenancy model from these fixtures.
- Preserve the intended multi-company product behavior when designing the future integration: a Job Seeker has one candidate account and can apply to vacancies across multiple companies. Candidate accounts must not be restricted to a single company.
- Some public vacancy presentation records include `companyId` values. These are mock display data, not confirmation of a database key, foreign key, or relationship.
- Do not invent or implement database tables, fields, keys, or relationships from the current frontend mock structure.
- The database schema and final business rules must be confirmed before backend relationships are designed. The existing PDF in `docs/` is a reference to review, not permission to assume an unconfirmed schema.

## Browser-local demo behavior and limitations

- Candidate profiles, saved vacancy IDs, applications, company request decisions, and Employer demo changes are stored locally in the current browser profile.
- Passwords are not stored or verified; this is not authentication suitable for real accounts.
- CV files are not uploaded or persisted. CV-related records contain metadata only.
- Applications are not delivered to employers. Leave and payroll behavior is illustrative and does not apply legal or country-specific rules.
- Super Admin and Employer dashboard metrics include presentation-only values; not every summary is derived from the editable module records.
- Public vacancies are mock listings and are not currently gated by company approval state.

## Future integration responsibilities

Before connecting a backend, confirm the approved database schema, business rules, and API contract with the project stakeholders. Integrate through the agreed frontend API/service boundary; the browser frontend must not connect directly to SQL Server. Define company scoping, authentication/authorization, validation, file storage, application delivery, and leave/payroll rules as separate approved work. No endpoints or database relationships are specified by this handoff.
