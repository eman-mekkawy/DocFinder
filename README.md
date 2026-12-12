
# 🩺 DocFinder — Smart Clinic & Appointment System

A responsive full-stack web application designed to bridge the gap between patients and medical clinics, offering smart appointment scheduling, doctor discovery, queue management, and role-based workflows for patients, doctors, clinic managers, and administrators.

## Live Deployment & Cloud Infrastructure

- **Frontend (`docfinder-app` — Vercel):** [https://doc-finder-sandy-ten.vercel.app](https://doc-finder-sandy-ten.vercel.app)
- **Backend API (`DocFinder-1` — Railway):** [https://docfinder-production-6c674466.up.railway.app](https://docfinder-production-6c674466.up.railway.app) (Health Check: `https://docfinder-production-6c674466.up.railway.app/api/health`)
- **Database:** MongoDB Atlas (Cloud MongoDB cluster)
- **Complete Project Drive Folder (Google Drive):** [Open DocFinder Drive](https://drive.google.com/drive/folders/11ANuFCsbFZ5MkSxK6atELJLOORMBExPd?usp=sharing)
- **UI/UX Mockups Folder (Google Drive):** [Open UI/UX Mockups](https://drive.google.com/drive/folders/10ZG4-H4SOTH1X7J4ZRUZfadQKR1D48Rp?usp=sharing)
- **Documentation & Assets Folder (Google Drive):** [Open Project Docs](https://drive.google.com/drive/folders/14tIy2F5LwQ8Xqw4YHq87z_NN7Du9NlBT?usp=sharing)

## Visual Architecture & Structure

![DocFinder Architecture & Workflow](workflow-architecture.jpeg)
![DocFinder Repository & Folder Structure](project-structure.jpeg)
![DocFinder Testing & Quality Assurance](testing-qa-overview.jpeg)

## Tech Stack

### Frontend (`docfinder-app`)
- React + Vite 8.3
- Bootstrap 5.3 for responsive UI components
- Lucide React for icon set
- ESLint 10 with React Hooks and React Refresh plugins

### Backend (`DocFinder-1`)
- Node.js + Express.js 4.21
- MongoDB via Mongoose 8.7
- `bcryptjs` for password hashing
- `jsonwebtoken` for authentication
- `dotenv` for environment variable configuration

### Database & Version Control
- **Database:** MongoDB (Mongoose) — document-based database with schemas for Users, Clinics, Doctors, Appointments, Medical Records, and Reviews
- **Version Control:** Git & GitHub

## Core Features

### Frontend (`docfinder-app`)
- **Doctor Directory & Search:** Filter doctors by specialty, location, and availability
- **Appointment Booking:** Booking management with view, reschedule, and cancel flows
- **Patient Dashboard:** View appointments, medical records, favorites, and profile settings
- **Clinic Management:** Manage clinic profiles, doctors, and appointment schedules
- **Admin Panel:** Administrative control over doctors, patients, clinics, and appointments
- **Responsive Design:** Layouts designed across mobile (`360px`), tablet (`768px`), and desktop (`1280px+`) viewports
- **Role-Based Access Control:** Separate views and permissions for Patients, Doctors, Clinic Managers, and Admins
- **Data Catalog:** Data service layer for loading and managing application catalog data

### Backend (`DocFinder-1`)
- **RESTful API:** Resource routes covering `/api/auth`, `/api/users`, `/api/clinics`, `/api/clinic-manager`, `/api/doctors`, `/api/doctors/reviews`, `/api/appointments`, `/api/admin`, and `/api/records`
- **Authentication:** JWT-based auth routes with signup, login, logout, and protected endpoints
- **User Management:** CRUD operations for users with roles (`patient`, `doctor`, `clinic_manager`, `admin`), profile data, preferences, favorites, and permissions
- **Clinic & Doctor Management:** Clinic and doctor profiles, specialty filtering, ratings, reviews, and availability
- **Appointments & Queue Tracking:** Booking, rescheduling, cancellation, status tracking, queue numbers, and estimated waiting times
- **Medical Records & Health Preferences:** Medical record access and patient health preferences (allergies, blood type, chronic conditions, preferred specialties)
- **Validation, Error Handling & Health Check:** Schema/input validation, global error handling (`404` and `500`), and `/api/health` database status check

### Full-Stack Integration
- Role-based navigation and route protection across frontend and backend layers
- End-to-end appointment booking and status updates
- Role-aware access to medical records and persistent favorites/saved clinics

## Folder Structure

### Root Directory (`DocFinder/`)

| File / Folder | Description |
| --- | --- |
| `DocFinder-1/` | Backend API, schemas, routes, middleware, and seed scripts |
| `docfinder-app/` | Frontend React + Vite application |
| `docs/` | Project documentation, proposal, presentation files, and infographic |
| `.gitignore` | Git ignore rules |
| `README.md` | Main repository overview and setup guide |

### Documentation & Project Assets (`docs/`)

| File | Description |
| --- | --- |
| `docs/DocFinder_Documentation.pdf` | Full project documentation (planning, analysis, architecture, and implementation) |
| `docs/Project_Proposal.pdf` | Initial project concept, scope, and preparation documentation |
| `docs/DocFinder_Presentation.pdf` | Presentation slides in PDF format |
| `docs/DocFinder_Presentation.pptx` | Presentation slides in PowerPoint format |
| `docs/infographic.png` | Visual summary of the platform and workflows |

### Backend (`DocFinder-1/`)

| File / Folder | Description |
| --- | --- |
| `server.js` | Main entry point — Express app, middleware, route registration, and server startup |
| `package.json` | Dependencies (`express`, `mongoose`, `bcryptjs`, `jsonwebtoken`, `dotenv`, `cors`) and scripts |
| `config/db.js` | MongoDB connection setup using environment configuration |
| `routes/` | API route modules (`authRoutes`, `userRoutes`, `clinicRoutes`, `clinicManagerRoutes`, `doctorRoutes`, `doctorReviewRoutes`, `appointmentRoutes`, `adminRoutes`, `medicalRecordRoutes`) |
| `models/` | Mongoose schemas (`users/User.js`, `clinic/`, `doctor/`, `appointment/`, `medicalRecord/`, `review/`) |
| `middleware/` | Authentication, authorization, and error-handling middleware |
| `seed/` | Database seeding scripts (`seed_with_data.js`, `seed-admin.js`) |
| `.env` | Local environment variables (`PORT`, `MONGO_URI`, `JWT_SECRET`) — not committed to Git |

### Frontend (`docfinder-app/`)

| File / Folder | Description |
| --- | --- |
| `src/App.jsx` | Main application routes using React Router |
| `src/main.jsx` | Application entry point |
| `src/pages/` | Feature pages (`home/`, `findDoctors/`, `auth/`, `booking/`, `doctorDashboard/`, `patientDashboard/`, `clinic/`, `admin/`, `about/`, `contactUs/`, `ourSpecialists/`, etc.) |
| `src/components/` | Reusable components (`navbar/`, `footer/`, `doctorAvatar/`, etc.) |
| `src/utils/` | Auth helpers, permissions, booking flow, and scheduling utilities |
| `src/services/` | API and data catalog services (`catalogApi.js`, `docfinderAuth.js`) |
| `src/styles/` | Component and page CSS stylesheets |
| `src/data/` | Static/fallback data modules |
| `src/hooks/` | Custom React hooks (`useCatalog`, etc.) |
| `package.json` | Frontend dependencies and scripts |

## Setup & Local Development

### Prerequisites
- Node.js 18+
- MongoDB (local instance or MongoDB Atlas)
- `npm`

### Backend Setup (`DocFinder-1/`)
1. Install dependencies:

```bash
cd DocFinder-1
npm install
```

2. Configure environment variables in `.env` (`PORT`, `MONGO_URI`, `JWT_SECRET`).
3. Seed initial data (if applicable):

```bash
npm run seed
```

4. Start the backend server:

```bash
npm run dev
```

The API runs on `http://localhost:5000` (health check: `GET http://localhost:5000/api/health`).

### Frontend Setup (`docfinder-app/`)
1. Install dependencies:

```bash
cd docfinder-app
npm install
```

2. Start the development server:

```bash
npm run dev
```

The app runs on `http://localhost:5173`.
3. Run linting and production build checks:

```bash
npx eslint src
npm run build
```

## API Endpoints

| Method & Path | Description |
| --- | --- |
| `GET /api/health` | Health check with database connection status |
| `POST /api/auth/signup` | Register a new user |
| `POST /api/auth/login` | Authenticate user and issue token |
| `GET /api/auth/me` | Get current authenticated user profile |
| `PUT /api/auth/profile` | Update current user profile |
| `GET /api/users` | Get all users (admin) |
| `GET /api/users/:id` | Get user by ID |
| `PUT /api/users/:id` | Update user by ID |
| `GET /api/clinics` | Get all clinics |
| `GET /api/clinics/:id` | Get clinic details by ID |
| `GET /api/doctors` | Get doctors list with filters |
| `GET /api/doctors/:id` | Get doctor profile by ID |
| `POST /api/appointments` | Book a new appointment |
| `GET /api/appointments` | Get user appointments |
| `PUT /api/appointments/:id` | Reschedule or cancel an appointment |
| `GET /api/admin/analytics` | Get admin analytics and reports |
| `GET /api/records` | Get medical records based on role/access |
| `GET /api/reviews` | Get doctor reviews |

## Verification & Notes

- **Quality Checks:** Frontend ESLint (`npx eslint src`), Vite production build (`npm run build`), and backend syntax checks (`node --check`) are verified.
- **UI & Preferences:** Supports light/dark theme (`docfinder_theme`) and language (`docfinder_lang`) preferences with modular stylesheets.
- **Security:** Keep `.env` files and credentials out of version control; ensure Drive folders are shared appropriately (`Anyone with the link` for viewers).

---

🩺 **DocFinder** — Connecting patients with the care they need, efficiently and conveniently.