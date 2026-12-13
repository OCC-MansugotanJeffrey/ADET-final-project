# Sinturon Tanaw (`sinturon_mobile`)

**Sinturon Tanaw** is a cross-platform **Dojo & Martial Arts Student Management System** built with **React Native (Expo Router + TypeScript)** and a **PHP + MySQL** REST API. It runs seamlessly on **Desktop Web Browsers**, **Android Mobile Devices**, and **Expo Go**.

---

## Key Features

### Student Portal (`(student)`)
* **Dojo Member Dashboard:** Displays active belt rank, rank progression order, enrollment status, and Philippine mobile contact (`09XX-XXX-XXXX`).
* **Real-Time Promotion Eligibility:** Automatically tracks **classes attended** and **months on current belt** against the next belt rank's promotion requirements.
* **Attendance Summary & History:** Visual breakdown of **Present (`P`)**, **Absent (`A`)**, and **Excused (`E`)** records with full training history.

### Admin / Head Instructor Portal (`(admin)`)
* **Student Management:** Enroll, edit, search, filter, and withdraw students with automatic Philippine mobile number formatting and duplicate validation.
* **Attendance Roll Call & Backfill:** Mark daily attendance (`Present / Absent / Excused`) or record past attendance dates (enforcing `belt_start_date` boundaries).
* **Belt Rank Progression Rules:** Configure belt names, colors, rank order, minimum classes, and minimum months required for promotion.
* **Promotion Tests:** Schedule belt tests, evaluate eligibility, and record **Pass & Promote** (automatically updating the student's active belt rank) or **Fail** outcomes.
* **User Account Management:** Create, update, link, and manage **Admin** and **Student** login accounts with token-based authentication.

---

## Tech Stack

* **Frontend (Web & Mobile):** React Native, Expo SDK, Expo Router (TypeScript)
* **Backend API:** PHP (PDO + Prepared Statements, Bearer Token Authentication)
* **Database:** MySQL / MariaDB
* **Production Hosting:**
  * **Web App:** Netlify (Static Web Export + API Proxy)
  * **Backend & Database:** AwardSpace (PHP + MySQL)
  * **Mobile App:** Android `.apk` via Expo Application Services (EAS Build)

---

## Project Structure

```text
sinturon_mobile/
├── api/                         # PHP REST API & MySQL bootstrap
│   ├── _auth.php                # CORS, preflight, and Bearer token verification
│   ├── _db.php                  # PDO database connection loader
│   ├── config.local.php         # Environment DB credentials (ignored in Git)
│   ├── mobile_login.php         # Authentication endpoint
│   ├── students.php             # Student CRUD & promotion eligibility
│   ├── attendance.php           # Roll call, backfill, and attendance logs
│   ├── belts.php                # Belt rank rules management
│   ├── tests.php                # Promotion test scheduling & grading
│   └── users.php                # Admin & student user accounts
├── assets/images/               # App icons, splash screen, and web favicon
├── public/
│   └── _redirects               # Netlify HTTPS-to-HTTP API proxy & SPA routing
├── src/
│   ├── app/
│   │   ├── _layout.tsx          # Root navigation stack
│   │   ├── index.tsx            # Entry redirect
│   │   ├── login.tsx            # Unified login screen
│   │   ├── (admin)/             # Instructor tabs (students, attendance, belts, tests, users)
│   │   └── (student)/           # Student dashboard & progress view
│   ├── components/              # Reusable UI components (BrandMark, cards, badges)
│   ├── api.ts                   # Fetch wrapper with token injection & error parsing
│   ├── config.ts                # Environment-aware API base URL
│   └── theme.ts                 # Design tokens, typography, and belt color palette
├── app.json                     # Expo & Android APK configuration
└── package.json                 # Project dependencies & scripts
```

---

## Local Development Setup (XAMPP + Expo)

### 1. Database & PHP Backend
1. Start **Apache** and **MySQL** in **XAMPP Control Panel**.
2. Place the project inside `C:\xampp\htdocs\sinturon_mobile`.
3. Open `http://localhost/phpmyadmin`, create a database named `sinturon_mobile`, and import your `.sql` schema.
4. Create `api/config.local.php`:
   ```php
   <?php
   return [
       'db_host' => 'localhost',
       'db_name' => 'sinturon_mobile',
       'db_user' => 'root',
       'db_pass' => '',
   ];
   ```

### 2. Frontend App
1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure `src/config.ts` with your local URLs:
   ```ts
   import { Platform } from 'react-native';

   export const API_URL =
     Platform.OS === 'web'
       ? 'http://localhost/sinturon_mobile/api'
       : 'http://YOUR_LOCAL_IPV4/sinturon_mobile/api';
   ```
3. Start the Expo development server:
   ```bash
   npx expo start -c
   ```
   * Press **`w`** to open in your desktop browser, or scan the QR code with **Expo Go** on Android.

---

## Production Deployment

* **Web Build:** Export static bundle with `npx expo export --platform web` and deploy the `dist/` folder to **Netlify**.
* **Android APK Build:** Configure `eas.json` (`"buildType": "apk"`) and build via `eas build -p android --profile preview`.
