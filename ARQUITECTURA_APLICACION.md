# AutoMed Architecture

AutoMed is a full-stack telemedicine web application. Its architecture is divided into three main parts:

- `frontend`: Angular application for the user interface.
- `backend`: REST API built with Node.js, Express, and TypeScript.
- `bd`: SQL schema and migration scripts for MySQL.

The overall application flow is:

```text
Angular 17 frontend
  -> HTTP services / Socket.IO client
  -> Express REST API
  -> backend domain services
  -> MySQL
  -> local storage for PDFs and signatures
```

This separation allows the frontend to handle the user experience, navigation, forms, and UI state, while the backend handles business rules, authentication, authorization, reports, document generation, teleconsultations, and persistence.

## Overview

The application supports:

- Role-based authentication: `PACIENTE`, `DOCTOR`, and `ADMIN`.
- Medical appointment management.
- Medication and reminder management.
- Health habit logging and tracking.
- Patient progress tracking.
- Teleconsultations with real-time messaging.
- Medical reports with digital signatures, PDFs, and auditing.
- Patient management by healthcare professionals.
- Administration of patients, catalogs, and logs.

The architecture combines an Angular SPA with an Express REST API. Socket.IO handles features that require immediate updates, such as teleconsultation messages.

## Frontend

The frontend is located in `frontend/` and uses Angular 17 with standalone components.

The bootstrap entry point is:

```text
frontend/src/main.ts
```

It runs:

```ts
bootstrapApplication(AppComponent, appConfig)
```

The global configuration is defined in:

```text
frontend/src/app/app.config.ts
```

It includes:

- `provideRouter(routes)`: registers the main routes.
- `provideHttpClient(withInterceptors([authInterceptor]))`: enables HTTP and the authentication interceptor.
- `provideAnimations()`: enables Angular animations.

The root UI component is `AppComponent`, whose template renders the shared layout:

```html
<app-layout></app-layout>
```

This means the entire application uses a shared structure with a navbar, sidebar, and `router-outlet`.

## Layout and Navigation

The layout is defined in:

```text
frontend/src/app/layout/layout.component.ts
frontend/src/app/layout/layout.component.html
```

It contains:

- `NavbarComponent`
- `SidebarComponent`
- `RouterOutlet`

The sidebar only appears when the user is authenticated and has a valid role. This is determined using `computed()` based on `AuthService`.

The navbar is defined in:

```text
frontend/src/app/layout/navbar/navbar.component.ts
```

Its responsibilities are:

- Display public links when the user is not signed in.
- Display private links based on the user's role.
- Handle logout.
- Display the notification count.
- Enable quick search with `Ctrl/Cmd + K`.
- Refresh notifications during navigation.

The sidebar is defined in:

```text
frontend/src/app/layout/sidebar/sidebar.component.ts
```

It displays different options depending on the role:

- Patient: calendar, progress, habits, reports, and teleconsultations.
- Doctor: calendar, patients, reports, signatures, and teleconsultations.
- Admin: patients, catalog, and log monitoring.

## Routing

The main routes are defined in:

```text
frontend/src/app/app.routes.ts
```

The application uses `loadComponent` and `loadChildren` to load screens on demand. This reduces the initial application bundle size.

Key routes:

- `/`: public home page.
- `/auth`: login, registration, and password recovery.
- `/calendar`: appointment and medication calendar.
- `/evolution`: patient progress.
- `/habits`: health habits.
- `/reports`: medical reports.
- `/teleconsulta`: teleconsultation.
- `/profile/patient`: patient profile.
- `/profile/professional`: professional profile.
- `/admin/patients`: patient administration.
- `/admin/catalog`: administration catalog.
- `/admin/logs`: logs.

Route guards are defined in:

```text
frontend/src/app/core/guards/auth.guard.ts
frontend/src/app/core/guards/role.guard.ts
```

`AuthGuard` checks whether a token exists. `RoleGuard` checks the roles required by the route. In the current routing setup, protection relies primarily on the backend, complemented by role-dependent UI elements.

## Frontend Authentication

The main service is:

```text
frontend/src/app/core/services/auth.service.ts
```

It manages:

- Login.
- Registration.
- Password recovery.
- Logout.
- JWT token.
- Current user.
- Current role.

It uses three state mechanisms:

- `localStorage`: persists `auth_token` and `auth_user`.
- `BehaviorSubject`: exposes the current user as an observable.
- `signal`: exposes reactive login and role state.

This combination serves practical purposes:

- `localStorage` keeps the session after a page refresh.
- `BehaviorSubject` integrates with RxJS code.
- `signal` and `computed` fit modern Angular and simplify reactive UI logic.

When the user signs in:

1. The login component calls `authService.login`.
2. The service calls `/auth/login`.
3. If the backend returns a token, it is saved in `localStorage`.
4. The user is saved.
5. The role is extracted from the JWT.
6. The reactive signals are updated.
7. The user is redirected.

The interceptor is defined in:

```text
frontend/src/app/core/interceptors/auth.interceptor.ts
```

It adds the following header to each request:

```http
Authorization: Bearer <token>
```

If it receives a `401` response, it logs the user out.

## Frontend Services

Communication with the backend is organized by domain:

- `ApiService`: base HTTP client.
- `AuthService`: authentication and session management.
- `AppointmentsService`: appointments and locations.
- `MedicationsService`: medication and reminders.
- `HabitsService`: habits and recommendations.
- `ReportsService`: reports, report types, auditing, and PDFs.
- `TeleconsultationService`: REST and Socket.IO for teleconsultations.
- `NotificationsService`: computed notifications.
- `AdminService`: patients, catalogs, and administration logs.
- `SignaturesService`: professional signatures.

This separation prevents duplicate HTTP logic in components. Components focus on the UI and delegate data access to services.

## Page and Screen State

The application does not use a centralized global store such as Redux/NgRx, although NgRx dependencies are installed. State is primarily managed using:

- Angular services,
- `BehaviorSubject`,
- `signal`,
- `computed`,
- local component properties,
- template-driven forms,
- reactive forms.

The observed architectural approach is:

- Global state only for authentication, role, user, and notifications.
- Local state for each screen.
- Derived state calculated using `computed` or getters.
- Server state loaded through HTTP services.

### Login

File:

```text
frontend/src/app/features/auth/components/login/login.component.ts
```

Local state:

- `dni`
- `password`
- `errorMessage`
- `isSubmitting`
- `registerQueryParams`

It also has a getter:

```ts
get isFormValid(): boolean
```

This state is local because it only affects the login form.

### Calendar

File:

```text
frontend/src/app/features/patient/calendar/calendar.page.ts
```

It makes extensive use of `signal` and `computed`.

Identity state:

- `currentUserId`
- `currentRole`
- `currentPatientId`

Selection state:

- `selectedPatientId`
- `availablePatients`

View state:

- `viewYear`
- `viewMonth`

Loaded data:

- `appointmentsData`
- `appointmentLocations`
- `medicationsData`
- `medicationCatalog`

UI state:

- `isLoading`
- `loadingError`
- `showAppointmentForm`
- `showMedicationForm`
- `selectedAppointment`

Forms:

- `appointmentForm`
- `medicationForm`

Derived state:

- `events`
- `upcoming`
- `alarms`
- `monthLabel`
- `monthOptions`
- `monthGrid`

The calendar combines appointments and medication into a single visual event model. It also normalizes dates to avoid time zone errors.

### Habits

File:

```text
frontend/src/app/features/patient/habits/habits.page.ts
```

Main state:

- `tab`: active tab.
- `week`: data for the visible week.
- `allHabits`: records loaded from the backend.
- `isLoading`
- `isSavingHabit`
- `error`
- `selectedIndex`
- `weekStart`

Modal state:

- `showModal`
- `modalType`
- `modalValue`
- `modalNotes`
- `modalDate`

Recommendation state:

- `showRecommendationsModal`
- `recommendations`
- `isGeneratingRecommendations`
- `recommendationsError`

Derived state:

- `weekDates`
- `weekLabel`
- `selectedDay`
- `selectedDateLabel`
- sleep, exercise, nutrition, and stress data series.

The screen transforms flat database records into a weekly view with charts and summaries.

### Reports

List:

```text
frontend/src/app/features/reports/reports-list.component.ts
```

State:

- `reports`
- `reportTypes`
- `isLoading`
- `selectedStatus`
- `selectedReportTypeId`
- `fromDate`
- `toDate`
- `selectedPerson`
- `searchText`
- `currentPage`
- `pageSize`

Some filters, such as status, type, and dates, are sent to the server. Others, such as text search and person filters, are applied locally. This avoids unnecessary requests.

Editor:

```text
frontend/src/app/features/reports/report-editor.component.ts
```

It uses `ReactiveFormsModule` and `FormGroup` because creating or editing reports requires more structured validation:

- patient is required,
- report type is required,
- title is required and must meet a minimum length,
- body is required and must meet a minimum length.

State variables:

- `reportForm`
- `reportTypes`
- `patients`
- `report`
- `selectedReportType`
- `isLoading`
- `isSaving`
- `isEditing`
- `isPatientsLoading`
- `patientsError`

### Teleconsultation

File:

```text
frontend/src/app/features/teleconsultation/teleconsultation.page.ts
```

Main state:

- `conversations`
- `messages`
- `doctors`
- `patients`
- `selectedConversation`
- `loading`
- `sending`
- `closing`
- `generatingSummary`
- `creatingMeetAppointment`
- `error`
- `meetAppointmentUrl`

Form inputs:

- `newMessage`
- `newPurpose`
- `selectedDoctorId`
- `meetPatientId`
- `meetTitle`
- `meetDate`
- `meetTime`
- `meetNotes`

The screen subscribes to two service streams:

- `messages$`
- `closed$`

When a new message arrives, the current conversation and the conversation list are updated. Duplicate messages are prevented by checking the `id`.

## Notifications

File:

```text
frontend/src/app/core/services/notifications.service.ts
```

Notifications are calculated from:

- upcoming appointments,
- medications,
- latest teleconsultation messages.

It uses `forkJoin` to load multiple sources at the same time.

Read status is saved locally in `localStorage` using computed identifiers. This is a simple, lightweight solution, although it does not synchronize read status across devices.

## Backend

The backend is located in:

```text
backend/
```

It uses:

- Express.
- TypeScript.
- MySQL with `mysql2/promise`.
- JWT.
- bcryptjs.
- Socket.IO.
- helmet.
- cors.
- multer.
- handlebars.
- playwright.
- Jest.
- ESLint.

The entry point is:

```text
backend/src/index.ts
```

Startup flow:

1. Load environment variables with `dotenv`.
2. Create the Express application.
3. Configure security with `helmet`.
4. Configure CORS.
5. Configure JSON and URL-encoded body parsing.
6. Serve signatures as static files.
7. Initialize the database.
8. Create the HTTP server.
9. Create the Socket.IO server.
10. Register teleconsultation socket handlers.
11. Import routes after initializing the database.
12. Mount routes under `/api`.
13. Register the 404 handler.
14. Start the server.

Importing routes after initializing the database prevents services from attempting to use the MySQL pool before it is ready.

## Database

The connection is defined in:

```text
backend/src/db/connection.ts
```

The application uses a MySQL pool with:

- `connectionLimit: 10`
- `waitForConnections`
- `enableKeepAlive`

It also provides helpers:

- `query`
- `queryOne`
- `execute`

The SQL scripts are located in:

```text
bd/structure/db_script.sql
bd/data/
```

Main tables:

- `users`
- `roles`
- `user_roles`
- `patient_profiles`
- `professional_profiles`
- `professional_categories`
- `appointments`
- `medication_alarms`
- `habit_logs`
- `consultations`
- `messages`
- `medical_reports`
- `report_types`
- `professional_signatures`
- `report_revisions`
- `report_access_audit`
- `report_access_permissions`
- `appointment_locations`
- `medication_catalog`
- `notifications`

Separating `users`, `patient_profiles`, and `professional_profiles` keeps shared identity information in one table and specific data in dedicated profiles.

## Backend Authentication

Routes:

```text
backend/src/routes/auth.routes.ts
```

Service:

```text
backend/src/services/auth.service.ts
```

Registration:

1. Validate DNI (Spanish national ID), password, and name.
2. Validate the `PACIENTE` or `DOCTOR` role.
3. Require a medical registration number for doctors.
4. Check for duplicate DNI values.
5. Check for duplicate medical registration numbers, if applicable.
6. Hash the password with bcrypt.
7. Insert the user.
8. Assign the role.
9. Create the patient or professional profile.
10. Generate a JWT.

Login:

1. Find the user by DNI.
2. Compare the password using bcrypt.
3. Verify that the user is active.
4. Retrieve the user.
5. Generate a JWT.

The JWT includes:

- `userId`
- `patientId` when applicable
- `dni`
- `role`
- a 7-day expiration.

Including `patientId` in the token allows several screens to load patient data without first requesting the full profile.

## Middleware

Authentication:

```text
backend/src/middleware/auth.middleware.ts
```

It validates the JWT and populates `req.user`.

Roles:

```text
backend/src/middleware/role.middleware.ts
```

It checks whether the user has any of the required roles.

This matters because security is enforced in the backend. The UI can hide buttons, but the backend decides whether an action is allowed.

## Backend Pattern

The overall structure follows this pattern:

```text
route/controller -> service -> database
```

Routes receive HTTP requests. Controllers or services apply business rules. Services access MySQL.

This separation keeps the API organized by domain.

## Appointments and Medication

Backend service:

```text
backend/src/services/appointments.service.ts
```

It manages:

- appointments by patient,
- appointments by doctor,
- appointments filtered by doctor and patient,
- creation,
- updates,
- deletion,
- appointment locations.

In the frontend, the calendar combines appointments and medication reminders in a single view by transforming both models into visual events.

Dates are normalized to the `YYYY-MM-DD` format to avoid common time zone errors.

## Habits and AI

Backend service:

```text
backend/src/services/habits.service.ts
```

It manages the following habits:

- `SLEEP`
- `EXERCISE`
- `NUTRITION`
- `STRESS`

When the type is `NUTRITION`, the text entered by the patient is analyzed and a nutritional score is calculated using `NutritionScoreService`.

The result is stored as a numeric value, and the explanation is added to the notes.

## Medical Reports

Routes:

```text
backend/src/routes/reports.routes.ts
```

Service:

```text
backend/src/services/report.service.ts
```

Features:

- create a report,
- list reports,
- retrieve a report,
- edit a draft,
- sign a report,
- generate a PDF,
- download a PDF,
- audit access,
- manage digital signatures.

Report statuses:

- `draft`: editable draft.
- `signed`: signed, with a generated PDF.
- `archived`: archived.

Signing turns the report into a more stable document, with a generated PDF and auditing. This decision matters because signed documents in a medical context need to be traceable.

## Teleconsultation

Frontend service:

```text
frontend/src/app/core/services/teleconsultation.service.ts
```

Backend socket handler:

```text
backend/src/sockets/teleconsultation.socket.ts
```

Teleconsultations combine REST and Socket.IO:

- REST: list conversations, create a teleconsultation, load history, close a conversation, and generate a summary.
- Socket.IO: join a room, send messages, and receive messages in real time.

Flow:

1. The client connects with a JWT.
2. The backend validates the token.
3. The user joins `consultation:<id>`.
4. When a message is sent, the sender's participation is validated.
5. The message is saved.
6. `message_created` is emitted to the room.
7. If the consultation is closed, `consultation_closed` is emitted.

Socket.IO is used because a medical chat should not rely on page refreshes or constant polling.

## Administration

Frontend service:

```text
frontend/src/app/core/services/admin.service.ts
```

Screens:

```text
frontend/src/app/features/admin/
```

It supports:

- managing patients,
- activating or deactivating users,
- deleting patients,
- managing the medication catalog,
- managing report types,
- managing locations,
- reviewing logs.

The administration catalog avoids hardcoding values that may change, such as medications, locations, or report types.

## Tools and Rationale

Angular is used because the application is a large SPA with routes, forms, services, reusable components, and reactive state.

TypeScript is used to reduce errors in models, services, DTOs, and responses.

RxJS is used because Angular's `HttpClient` works naturally with observables and supports composing asynchronous operations.

Signals are used for modern local and derived state within components.

Express is used as a lightweight, straightforward REST backend.

MySQL is used because the application has clearly relational data: users, roles, profiles, appointments, reports, and audit records.

JWT is used for stateless authentication. The backend does not need to store sessions in memory.

bcryptjs is used to store passwords securely as hashes.

Socket.IO is used for real-time teleconsultations.

Handlebars and Playwright are used to generate PDFs from controlled HTML templates.

Multer is used to upload digital signature images.

Helmet and CORS are used for basic HTTP security and origin control.

Jest and Karma are used for backend and frontend testing.

ESLint is used for consistency and early error detection.

## Summary

AutoMed is built as an Angular SPA with mostly local state for each screen and shared services for common domains. The Express backend handles security, roles, business rules, persistence, auditing, PDF generation, and real-time communication.

The key state management decision is to avoid a large global store. Only concerns that span the entire application are global: authentication, role, user, and notifications. Everything else stays close to each screen, making the application easier to understand and maintain.

