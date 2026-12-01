# Digital HR Management System

Digital HR Management System is a frontend-only graduation project demonstrating public hiring pages and role-oriented HR portal workflows. It uses fictional data for presentation and browser-based demonstrations; it is not connected to a live HR platform.

## Project areas

### Public Website

- Bilingual public pages for the home page, company information, services, culture, careers, contact, FAQ, privacy, and terms.
- Sample vacancy listings with keyword and category filters, vacancy details, and links into the candidate application flow.
- The contact form provides client-side validation and confirmation only; it does not send a message.

### Super Admin Portal

- Platform overview and demo company directory.
- Company registration request review, including presentation-only approval and rejection decisions.
- Other platform areas that are not implemented are labelled as coming soon.

### Employer Portal

- Demo company profile and settings.
- Departments, positions, branches, employee directory, work schedules, attendance, and employee evaluations.
- Leave request review and a payroll record overview/editor using fictional currency values. This is not a payroll engine.

### Job Seeker Portal

- Demo registration and sign-in, candidate dashboard, and editable profile.
- CV metadata management, saved vacancies, applications to sample vacancies, and an application history.
- One demo candidate account can apply to sample vacancies associated with different demo companies.

## Technology

- HTML5, CSS3, and vanilla JavaScript.
- Browser APIs including the DOM, Fetch API, `localStorage`, `Intl`, and native dialog elements.
- JSON files for fictional mock data.
- No frontend framework, package manifest, dependency installation, build system, or server script is included.

## Run locally

Serve the project root (the directory containing `index.html` and `dashboard.html`) with a static HTTP server. An HTTP origin is recommended because the application fetches local HTML fragments and JSON fixtures.

If Python is installed, the standard-library server can be used:

```powershell
python -m http.server 8000
```

Then open:

- Public Website: `http://localhost:8000/`
- Portal shell: `http://localhost:8000/dashboard.html#dashboard`

Python is not bundled with this project and was not available in the environment used to inspect it. If it is unavailable on your computer, use another installed static-file server. There is no `npm` command for this project.

## Languages, layout, and styling

The interface supports English and Arabic. Language switching updates the document direction for LTR and RTL layouts. The shared CSS and page-specific styles provide responsive layouts for desktop and smaller screens.

## Frontend architecture and data

- `index.html` is the public website entry point; `dashboard.html` hosts the portal shell and its routed page templates.
- `config/routes.js` defines portal and child routes. `assets/js/router.js` handles hash navigation, while `components/layout/appShell.js` renders shared navigation.
- Shared UI elements live in `components/`; service modules live in `services/`.
- Fictional seed data lives in `mock/`. The public vacancy display fixture includes presentation data such as company identifiers.
- English and Arabic messages live in `i18n/en/` and `i18n/ar/`; shared and page-specific styles live in `assets/css/`.
- Services load mock JSON and use browser `localStorage` for selected demo records. Data is local to the browser profile and can be removed by clearing site data.

## Limitations

- There is no backend, API, or database integration.
- Authentication is for demonstration only. Passwords are not verified or stored.
- CV selection is not an upload: file binaries are not persisted; the demo stores safe metadata only.
- Candidate applications and Super Admin/Employer management changes use browser-local demo data. They are not delivered to employers or written to a shared system.
- Employer sample records represent one demo company. Public vacancy company identifiers and other mock relationships are not a confirmed database schema.
- Public vacancies are illustrative and are not filtered by Super Admin company approval decisions.
- Recruitment administration, Projects, and Training are deferred or shown as coming soon.
- Production authentication, authorization, persistence, file handling, business rules, API contracts, and database relationships require separate agreement and implementation.

See [HANDOFF.md](./HANDOFF.md) for continuation notes. A database/UI reference PDF is present at `docs/NBD_HR_Database_and_UI_Handoff_AR_EN (3).pdf`; confirm the authoritative schema and business rules before using it to design backend relationships.

## Project structure

```text
.
├── assets/
│   ├── css/                 # Shared, public, component, and Job Seeker styles
│   └── js/                  # Application startup and router
├── components/
│   ├── data-table/
│   ├── feedback/
│   ├── filters/
│   ├── forms/
│   └── layout/
├── config/                  # Application settings and route definitions
├── docs/                    # Existing database/UI reference PDF
├── i18n/
│   ├── ar/
│   └── en/
├── mock/
│   ├── employer/
│   ├── recruitment/
│   └── super-admin/
├── pages/
│   ├── employer/js/
│   ├── job-seeker/          # Standalone pages and portal scripts
│   ├── public/              # Public pages, templates, and scripts
│   └── super-admin/js/
├── services/                # Frontend data and persistence services
├── utils/
├── dashboard.html
└── index.html
```
