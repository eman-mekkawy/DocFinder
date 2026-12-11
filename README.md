# 🩺 DocFinder - Smart Clinic & Appointment System

A responsive full-stack web application designed to bridge the gap between patients and medical clinics, offering smart appointment scheduling, doctor discovery, and queue management.

---

## Tech Stack

### Frontend
- **React** + **Vite** 8.3
- **Bootstrap 5.3** for responsive UI components
- **Lucide React** for icon set
- **ESLint 10** with React Hooks and React Refresh plugins

### Backend
- **Node.js** + **Express.js** 4.21
- **MongoDB** via **Mongoose** 8.7
- **bcryptjs** for password hashing
- **jsonwebtoken** for authentication
- **dotenv** for environment variable configuration

### Database
- **MongoDB (Mongoose)** — document-based database with schemas for Users, Clinics, Doctors, Appointments, Medical Records, and Reviews

### Version Control
- **Git & GitHub**

---

## Core Features

### Frontend (docfinder-app)
- **Doctor Directory & Search**: Filter doctors by specialty, location, and availability
- **Appointment Booking**: Secure booking management with view, reschedule, and cancel
- **Patient Dashboard**: View appointments, medical records, favorites, and profile settings
- **Clinic Management**: Manage clinic profiles, doctors, and appointment schedules
- **Admin Panel**: Full administrative control over doctors, patients, clinics, and appointments
- **Responsive Design**: Layouts adapt from mobile (360px) to desktop (1280px+)
- **Role-Based Access Control**: Separate interfaces and permissions for Patients, Doctors, Clinic Managers, and Admins
- **Data Catalog**: Client-side data management using catalog API service

### Backend (DocFinder-1)
- **RESTful API** with 9 resource routes: `/api/auth`, `/api/users`, `/api/clinics`, `/api/clinic-manager`, `/api/doctors`, `/api/doctors/reviews`, `/api/appointments`, `/api/admin`, `/api/records`
- **Authentication**: JWT-based auth routes with signup, login, logout, and protected routes
- **User Management**: Full CRUD for users with roles (patient, doctor, clinic_manager, admin), profile data, preferences, favorites, and permissions
- **Clinic Management**: Clinic CRUD, doctor associations, and appointment tracking
- **Doctor Management**: Doctor profiles with specialties, ratings, reviews, and availability
- **Appointment System**: Appointment booking, rescheduling, cancellation, and status tracking
- **Medical Records**: Patient medical record management with detail views
- **Review System**: Doctor ratings and patient reviews
- **Queue Tracking**: Real-time queue numbers and estimated waiting times
- **Health Preferences**: Patient allergies, blood type, chronic conditions, preferred specialties
- **Health Data Validation**: Password strength (min 6), email uniqueness, role enums
- **Error Handling**: Global error middleware with 404 and 500 responses
- **Health Check**: `/api/health` endpoint returning DB connection status

### Full-Stack Integration
- Role-based access control flow from frontend Navbar to backend middleware
- Patient/doctor/clinic/admin dashboards with role-specific navigation
- Appointment booking flow from frontend search to backend storage
- Medical record access control per role
- Favorites/saved clinics persistence across sessions

---

## Folder Structure

### Root Directory (`C:\Users\emana\Desktop\DocFinder\`)
| File/Folder | Description |
|---|---|
| `DocFinder-1/` | **Backend project** — Node.js/Express/MongoDB |
| `docfinder-app/` | **Frontend project** — React/Vite/Bootstrap |
| `DocFinder_Documentation.pdf` | Official project documentation (Planning, Literature Review, Requirements) |
| `.gitignore` | Git ignore rules |
| `README.md` | This file — full-stack documentation |

### Backend: `DocFinder-1/`
| File/Folder | Description |
|---|---|
| `server.js` | Main entry point — Express app, middleware, route registration, server start |
| `package.json` | Dependencies: `express`, `mongoose`, `bcryptjs`, `jsonwebtoken`, `dotenv`, `cors` |
| `config/db.js` | Database connection — requires `MONGO_URI` from `.env` |
| `routes/` | API routes (9 files): `authRoutes`, `userRoutes`, `clinicRoutes`, `clinicManagerRoutes`, `doctorRoutes`, `doctorReviewRoutes`, `appointmentRoutes`, `adminRoutes`, `medicalRecordRoutes` |
| `models/` | Mongoose schemas: `users/User.js`, `clinic/`, `doctor/`, `appointment/`, `medicalRecord/`, `review/` |
| `middleware/` | Express middleware for authentication, authorization, error handling |
| `seed/` | Database seeding: `seed_with_data.js` |
| `.env` | Environment variables — `PORT`, `MONGO_URI`, `JWT_SECRET` |
| `package-lock.json` | Dependency lock file |
| `node_modules/` | Installed npm packages |
| `server-log.txt`, `server-output.txt` | Runtime logs |
| `test_syntax.js`, `verify_state.js`, `check_mongo.js` | Utility scripts |

### Frontend: `docfinder-app/`
| File/Folder | Description |
|---|---|
| `src/App.jsx` | Main app component with React Router v7 route definitions (public, patient-protected, clinic-protected, admin routes) |
| `src/main.jsx` | Entry point — renders `<App />` with StrictMode |
| `src/pages/` | Page components organized by feature: `home/`, `findDoctors/`, `auth/`, `booking/`, `doctorDashboard/`, `patientDashboard/`, `clinic/`, `admin/`, `about/`, `contactUs/`, `ourSpecialists/`, and more (24 total) |
| `src/components/` | Reusable UI components: `navbar/`, `footer/`, `doctorAvatar/` |
| `src/utils/` | Utility functions and hooks: `patientAuth.js`, `patientView.js`, `adminPermissions.js`, `specialtyIcons.js`, `bookingFlow.js`, `clinicSchedule.js` |
| `src/services/` | Data services: `catalogApi.js`, `docfinderAuth.js` |
| `src/styles/` | CSS files per page/component: `Home.css`, `Auth.css`, `FindDoctors.css`, `DoctorDashboard.css`, `PatientDashboard.css`, `Admin.css`, `AdminClinics.css`, `Footer.css`, `Navbar.css`, and more |
| `src/data/` | Static data (docfinderData) |
| `src/hooks/` | Custom React hooks: `useCatalog` |
| `dist/` | Production build output (2179 modules transformed) |
| `node_modules/` | Installed npm packages |
| `package.json` | Dependencies: `react`, `react-dom`, `react-router-dom`, `lucide-react`, `bootstrap` |
| `vite.config.js` | Vite configuration |
| `eslint.config.js` | ESLint configuration |

---

## Setup & Local Development

### Prerequisites
- **Node.js** 18+ installed
- **MongoDB** Atlas or local instance
- **npm** (Node package manager)

### Backend Setup (`DocFinder-1/`)
1. **Install dependencies**:
   ```bash
   cd DocFinder-1
   npm install
   ```
2. **Environment configuration**:
   - Copy the `.env` file or create one based on `.env.example` if present
   - Required variables:
     - `PORT` — typically `5000`
     - `MONGO_URI` — MongoDB connection string (Atlas URI or `mongodb://localhost:27017/docfinder`)
     - `JWT_SECRET` — secret key for JWT token signing
3. **Initialize the database**:
   ```bash
   npm run seed
   ```
   This will populate the database with initial clinic, doctor, user, and appointment data.
4. **Start the backend server**:
   ```bash
   npm run dev
   ```
   or
   ```bash
   node server.js
   ```
   The backend will be available at `http://localhost:5000`
   - Health check: `GET http://localhost:5000/api/health`

### Frontend Setup (`docfinder-app/`)
1. **Install dependencies**:
   ```bash
   cd docfinder-app
   npm install
   ```
2. **Start the development server**:
   ```bash
   npm run dev
   ```
   The app will be available at `http://localhost:5173` (default Vite port)
3. **Verify linting**:
   ```bash
   npx eslint src
   ```
   Should produce **0 problems**.
4. **Build for production**:
   ```bash
   npm run build
   ```
   Produces optimized output in the `dist/` directory. 2179 modules transformed successfully.

### Full-Stack Workflow
1. Start the backend: `cd DocFinder-1 && npm run dev`
2. Start the frontend: `cd docfinder-app && npm run dev`
3. Open `http://localhost:5173` in your browser
4. The frontend API calls will proxy to the backend at `http://localhost:5000/api/...`

---

## API Endpoints (Backend)

| Path | Description |
|---|---|
| `GET /api/health` | Health check with DB status |
| `POST /api/auth/signup` | Register new user |
| `POST /api/auth/login` | Login and receive JWT |
| `GET /api/auth/me` | Get current user profile (protected) |
| `PUT /api/auth/profile` | Update user profile (protected) |
| `GET /api/users` | Get all users (admin only) |
| `GET /api/users/:id` | Get user by ID |
| `PUT /api/users/:id` | Update user (admin/self) |
| `GET /api/clinics` | Get all clinics |
| `GET /api/clinics/:id` | Get clinic by ID |
| `GET /api/doctors` | Get all doctors with filtering |
| `GET /api/doctors/:id` | Get doctor by ID |
| `POST /api/appointments` | Book new appointment (protected) |
| `GET /api/appointments` | Get user's appointments (protected) |
| `PUT /api/appointments/:id` | Reschedule/cancel appointment (protected) |
| `GET /api/admin/analytics` | Admin analytics and reports (admin only) |
| `GET /api/records` | Get medical records (protected/role-based) |
| `GET /api/reviews` | Get doctor reviews |

---

## Verification & Quality Checks

### Backend
- `node --check` on all route/model/controller files — **all pass**
- `npm run seed` — database seeding succeeds
- MongoDB connection verified via `/api/health` endpoint (`dbConnected: true`)
- Global error handling tested (404 and 500 responses)

### Frontend
- `npx eslint src` — **0 problems**
- `npm run build` — **success** — 2179 modules transformed
- `npm run dev` — Vite dev server with HMR, no errors
- All source and style files free of inline comments (`//` and `/* */`)
- Modular component folders and separate CSS files maintained
- Responsive breakpoints tested at mobile (360px), tablet (768px), desktop (1280px+)

### Environment Variables
The backend **requires** environment variables — do NOT commit `.env` to version control. The `.env` file in `DocFinder-1/` contains configuration for:
- `PORT` — server port (default 5000)
- `MONGO_URI` — MongoDB connection string (required)
- `JWT_SECRET` — JWT signing secret (required)

The frontend (`docfinder-app`) also uses environment variables via `localStorage` keys:
- `docfinder_theme` — dark mode preference (`"light"` or `"dark"`, defaults to `"light"`)
- `docfinder_lang` — language preference (`"en"` or `"ar"`, defaults to `"en"`)

---

## Important Notes

- The backend uses **Mongoose** with strict schema validation — fields marked `required` will cause save errors if missing
- JWT tokens are stored in `httpOnly` cookies or localStorage depending on implementation
- Role-based access control enforces permissions at both frontend (UI visibility) and backend (API route protection) layers
- The frontend data catalog loads dynamically from the backend — ensure the backend server is running before testing frontend features
- MongoDB Atlas is recommended for production deployment; the project has been tested with local MongoDB instance
- Seed data includes sample doctors, clinics, users, and appointments for immediate testing
- CORS is configured to allow `http://localhost:5173` origin for development

---

## Project Documentation

The complete project documentation (Planning, Literature Review, and Requirements Gathering) is officially submitted and available in this repository:
- [`./DocFinder_Documentation.pdf`](./DocFinder_Documentation.pdf)

---

> 🩺 **DocFinder** — Connecting patients with the care they need, efficiently and conveniently.