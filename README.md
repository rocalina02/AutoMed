# AutoMed

AutoMed is a telemedicine web application for managing patients, healthcare professionals, medical appointments, medication plans, health habits, teleconsultations, signed medical reports, and access auditing.

The application is split into two parts:

- `backend`: REST API built with Node.js, Express, TypeScript, MySQL, JWT, and Socket.IO.
- `frontend`: Angular application with patient, professional, and administration modules.

## Features

- Role-based authentication: `PACIENTE`, `DOCTOR`, and `ADMIN`.
- Calendar for medical appointments and medication.
- Health habit logging and tracking.
- Patient progress tracking with clinical data visualization.
- Teleconsultations with real-time messaging.
- Medical report management, digital signatures, and PDF downloads.
- Professional module for patient follow-up.
- Administration module for patients, catalogs, and log monitoring.
- Medical report access auditing.

## Screenshots

Selected frames from the [application demo](demo/AutoMed_demo.mp4). The application interface is in Spanish.

### Home page

Public landing page with entry points for patients and healthcare professionals.

![AutoMed home page](demo/screenshots/home.png)

### Health habit tracking

Weekly sleep, exercise, nutrition, and stress charts in the patient area.

![Weekly health habit charts](demo/screenshots/health-habits.png)

### Teleconsultations

Professional view of a conversation, with message history and a PDF summary action.

![Teleconsultation conversation in the professional area](demo/screenshots/teleconsultation.png)

### Medical reports

Report filtering, draft and signed statuses, PDF downloads, and access to audit records.

![Medical report management](demo/screenshots/medical-reports.png)

### Access auditing

Administrator view of report actions, users, and timestamps.

![Report access audit log](demo/screenshots/audit-logs.png)

## Requirements

- Node.js 20 LTS recommended.
- npm.
- MySQL 8.
- Angular CLI, optional for running global commands.

The project may also build with other recent Node versions, although odd-numbered releases may display warnings because they are not LTS releases.

## Structure

```text
autoMed/
├── backend/                 Express + TypeScript API
├── frontend/                Angular application
├── bd/
│   ├── structure/           Base database script
│   └── data/                Incremental migrations
├── storage/                 Generated files: reports and signatures
├── init.sh                  Initial dependency installation
└── README.md
```

## Quick start

From the project root:

```bash
chmod +x init.sh
./init.sh
```

The script installs backend and frontend dependencies and creates the `.env` files from the examples.

## Configuration

### Backend

Edit `backend/.env`:

```env
NODE_ENV=development
PORT=3000

DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=telemedicina_tfg

JWT_SECRET=change_this_value
JWT_EXPIRY=7d

CORS_ORIGIN=http://localhost:4200
```

### Frontend

Edit `frontend/.env` if you need to change the API URL:

```env
NG_APP_API_URL=http://localhost:3000/api
NG_APP_ENV=development
NG_APP_LOG_LEVEL=debug
```

## Database

### Create the database from scratch

From the project root:

```bash
mysql -u root -p < bd/structure/db_script.sql
```

If the script does not create the database in your environment, create it first and then import the schema:

```bash
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS telemedicina_tfg CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p telemedicina_tfg < bd/structure/db_script.sql
```

### Apply migrations

After running the base script, apply the incremental scripts in `bd/data` in order:

```bash
mysql -u root -p telemedicina_tfg < bd/data/202605011242_add_roles.sql
mysql -u root -p telemedicina_tfg < bd/data/202605151030_add_reports_module.sql
mysql -u root -p telemedicina_tfg < bd/data/202605151100_add_reports_module_v2.sql
mysql -u root -p telemedicina_tfg < bd/data/202605151130_make_report_consultation_optional.sql
mysql -u root -p telemedicina_tfg < bd/data/202605161200_add_teleconsultation_module.sql
mysql -u root -p telemedicina_tfg < bd/data/202605221545_add_medication_alarm_end_date.sql
mysql -u root -p telemedicina_tfg < bd/data/202605221930_add_admin_catalog_crud.sql
mysql -u root -p telemedicina_tfg < bd/data/202605221945_remove_meet_urls_from_locations.sql
```

To check a column or table:

```bash
mysql -u root -p telemedicina_tfg -e "SHOW TABLES;"
mysql -u root -p telemedicina_tfg -e "DESCRIBE medication_alarms;"
```

## Run in development

Open two terminals.

Backend:

```bash
cd backend
npm install
npm run dev
```

The API is available at:

```text
http://localhost:3000/api
```

Frontend:

```bash
cd frontend
npm install
npm start
```

The application is available at:

```text
http://localhost:4200
```

## Build

Backend:

```bash
cd backend
npm run build
```

Run the compiled backend:

```bash
cd backend
npm start
```

Frontend:

```bash
cd frontend
npm run build
```

Production build:

```bash
cd frontend
npm run build:prod
```

## Tests

Backend:

```bash
cd backend
npm test
```

Frontend:

```bash
cd frontend
npm test
```

## Lint

Backend:

```bash
cd backend
npm run lint
```

Frontend:

```bash
cd frontend
npm run lint
```

## Main routes

Frontend:

- `/`: public page.
- `/auth`: login and registration.
- `/calendar`: appointment and medication calendar.
- `/habits`: habit logging.
- `/evolution`: patient progress.
- `/reports`: medical reports.
- `/teleconsulta`: teleconsultation.
- `/professional/patients`: professional patient follow-up.
- `/admin/patients`: patient administration.
- `/admin/catalog`: catalog.
- `/admin/logs`: log monitoring.

Backend:

- `/api/auth`
- `/api/users`
- `/api/appointments`
- `/api/medications`
- `/api/habits`
- `/api/reports`
- `/api/report-types`
- `/api/teleconsultations`
- `/api/patient-profiles`
- `/api/professional-profiles`
- `/api/admin`

## Local storage

The project uses `storage/` to store files generated by the application, such as:

- Medical report PDFs.
- Teleconsultation summaries.
- Digital signature images.

Do not upload files containing real sensitive data to public repositories.

## Security

- Passwords are hashed using `bcryptjs`.
- Authentication uses JWT.
- The backend uses CORS and Helmet.
- Module access depends on the user's role.
- Medical report access is recorded in an audit log.

Before deploying:

- Change `JWT_SECRET`.
- Use non-privileged database credentials.
- Review `CORS_ORIGIN`.
- Do not publish `.env`.
- Avoid real clinical data in test environments.

## Troubleshooting

### MySQL connection error

Check `backend/.env` and make sure MySQL is running:

```bash
mysql -u root -p -e "SELECT 1;"
```

### CORS error

Make sure `CORS_ORIGIN` in `backend/.env` matches the frontend URL:

```env
CORS_ORIGIN=http://localhost:4200
```

### The frontend calls the wrong API

Check `frontend/.env`:

```env
NG_APP_API_URL=http://localhost:3000/api
```

### Backend changes are not reflected

If you are running the compiled backend, rebuild it:

```bash
cd backend
npm run build
npm start
```

## Copyright

Copyright © 2026 Carolina Fernández. All rights reserved.

This project is part of AutoMed. Copying, distribution, modification, or commercial use without the express permission of the copyright holder is prohibited.
