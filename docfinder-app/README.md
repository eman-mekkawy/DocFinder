# DocFinder - Healthcare Directory Application

DocFinder is a full-stack web application for finding doctors, clinics, and specialists. Patients can browse healthcare providers, view appointments, and manage their health records. The platform supports multiple user roles including patients, doctors, clinic staff, and administrators.

---

## Project Overview

DocFinder is a React + Vite application that provides a comprehensive healthcare directory system. The application features role-based access control, allowing different user types to interact with appropriate features:

- **Patients**: Search for doctors, book appointments, view medical records, manage profile and settings
- **Doctors**: Manage profiles, view appointments, update availability
- **Clinic Managers**: Manage clinic profiles, view appointments and patients
- **Administrators**: Full access to manage doctors, clinics, appointments, users, and analytics

The application uses React Router for navigation, Bootstrap for styling, and Lucide React for icons. Data is managed through a client-side catalog system with local data sources.

---

## Tech Stack

- **Frontend**: React 19, React DOM 19, React Router DOM 7
- **Build Tool**: Vite 8.3
- **Styling**: Bootstrap 5.3, custom CSS modules
- **Icons**: Lucide React
- **Linting**: ESLint 10 with React Hooks and React Refresh plugins
- **Package Manager**: npm

---

## Folder & Component Structure

```
src/
├── App.jsx              # Main app component with route definitions
├── main.jsx             # Entry point
├── pages/               # Page components organized by feature
│   ├── home/            # Landing page with featured doctors, clinics, stats
│   ├── findDoctors/     # Doctor search and profile pages
│   ├── auth/            # Login and signup pages
│   ├── booking/         # Appointment booking flow
│   ├── doctorDashboard/ # Doctor-specific dashboard
│   ├── patientDashboard/# Patient dashboard
│   ├── clinic/          # Clinic-related pages
│   ├── admin/           # Admin panel pages
│   ├── about/, contactUs/, ourSpecialists/
│   └── more specialty pages
├── components/          # Reusable UI components
│   ├── navbar/          # Navigation bar with role-aware menus
│   ├── footer/          # Footer component
│   └── doctorAvatar/    # Doctor avatar display component
├── utils/               # Utility functions and hooks
│   ├── patientAuth.js   # Authentication state management
│   ├── patientView.js   # Patient-facing utilities
│   ├── adminPermissions.js # Admin role-based access control
│   ├── specialtyIcons.js # Specialty icon mapping
│   ├── bookingFlow.js   # Appointment booking logic
│   └── clinicSchedule.js # Clinic scheduling utilities
├── services/            # Data services and API clients
│   ├── catalogApi.js    # Data catalog service
│   └── docfinderAuth.js # Authentication service
├── styles/              # CSS styles organized by page/component
│   ├── Home.css, Auth.css, FindDoctors.css, etc.
│   ├── Admin.css, AdminClinics.css
│   └── Footer.css, Navbar.css
└── data/                # Static data (if present)
```

---

## Pages & Routes

The application uses React Router with the following route structure:

### Public Routes (accessible to all visitors)
- `/` - Home page
- `/doctors` - Find Doctors search page
- `/clinics` - Clinics listing page
- `/specialties` - Our Specialists page
- `/about` - About page
- `/contact` - Contact Us page
- `/login` - Login page
- `/signup` - Sign Up page
- `/booking` - Appointment booking page
- `/patient-profile` - Patient profile page

### Protected Patient Routes
- `/patient-dashboard` - Patient dashboard (requires authentication)
- `/patient-appointments` - Patient appointments history
- `/patient-profile` - Patient profile management
- `/patient-appointments` - View and manage appointments
- `/medical-records` - Medical records viewer
- `/record-details` - Detailed record view
- `/settings` - Patient settings
- `/favorites` - Favorite doctors/clinics
- `/reviews-activity` - Reviews and activity feed
- `/appointment-details` - Appointment detail view

### Protected Clinic Routes
- `/clinic/dashboard` - Clinic dashboard
- `/clinic/profile` - Clinic profile management
- `/clinic/doctors` - Manage clinic doctors
- `/clinic/appointments` - View clinic appointments
- `/clinic/walk-in` - Walk-in patient management

### Protected Admin Routes
- `/admin/dashboard` - Admin dashboard with analytics
- `/admin/doctors` - Manage doctors (CRUD)
- `/admin/patients` - Manage patients
- `/admin/appointments` - Manage appointments
- `/admin/clinics` - Manage clinics
- `/admin/analytics` - Analytics and reports
- `/admin/profile` - Admin profile management

---

## Key Features

- **Role-Based Access Control**: Different UI and functionality based on user role (patient, doctor, clinic, admin)
- **Doctor Search & Filtering**: Search doctors by name, specialty, location; view ratings and reviews
- **Appointment Booking**: Book, reschedule, and cancel appointments
- **Patient Dashboard**: View appointments, medical records, favorites, and profile settings
- **Clinic Management**: Manage clinic profiles, doctors, and appointment schedules
- **Admin Panel**: Full administrative control over doctors, patients, clinics, and appointments
- **Responsive Design**: Layouts adapt from mobile (360px) to desktop (1280px+)
- **Bootstrap Components**: Consistent styling using Bootstrap 5.3 grid and components
- **Lucide React Icons**: Consistent icon set throughout the interface
- **Data Catalog**: Client-side data management using the catalog API service

---

## Setup & Local Development

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Start development server**:
   ```bash
   npm run dev
   ```
   The app will be available at `http://localhost:5173` (default Vite port).

3. **Lint source files**:
   ```bash
   npx eslint src
   ```
   Verifies zero problems on the main codebase.

4. **Build for production**:
   ```bash
   npm run build
   ```
   Produces optimized output in the `dist/` directory. 2179 modules transformed successfully.

---

## Available Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start Vite development server with HMR |
| `npm run build` | Build production bundle with Vite |
| `npm run lint` | Run ESLint on all source files (aliases `npx eslint src`) |
| `npm run preview` | Preview production build locally |

---

## User Roles & Workflows

### Patients
- Browse doctors and clinics by specialty or location
- Book, reschedule, or cancel appointments
- View appointment history and medical records
- Manage profile information and settings
- Bookmark favorite providers

### Doctors
- View and update profile information
- Manage appointment schedule
- View patient appointments (clinic role) or personal appointments (doctor role)

### Clinic Managers
- Manage clinic profile and information
- View appointments and patient history
- Update clinic availability and services
- Manage associated doctors

### Administrators
- Full access to all management features
- User management (doctors, patients, clinics)
- Appointment approval and oversight
- Analytics and reporting
- System configuration

---

## Code Quality & Verification

- **ESLint**: `npx eslint src` passes with **0 problems**
- **Build**: `npm run build` succeeds with **2179 modules transformed**
- **Backend syntax**: All route/model/controller files pass `node --check`
- **No inline comments**: Source and style files are free of `//` and `/* */` comments
- **Modular structure**: Separate CSS files per component, dedicated utility functions, isolated hooks

---

## Notes

- The application is a client-side React SPA with data sourced from local catalog services
- No environment variables or external API keys are required for basic operation
- Routes are defined in `App.jsx` using React Router v7
- Component folders are modular and maintain separate CSS stylesheets
- Responsive breakpoints are handled at 480px, 768px, 1024px, and 1280px viewports
- Core brand colors are `#163452` (navy) and `#0D9488` (teal)