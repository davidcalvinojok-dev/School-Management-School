# School Management API

Backend for the School Management System. The API uses Node.js 20+, Express, and MySQL/MariaDB (XAMPP).

## System overview

This repository contains the school management REST API and its Expo/React Native mobile app in [`mobile/`](./mobile). The API handles account registration and sign-in, role-based access, profiles, and school data; the mobile app provides separate workspaces for administrators, teachers, and students.

The main workflows include:

- **Administrators and teachers:** dashboards, attendance, marks, timetable, notices, and student lookups.
- **Students:** personal dashboards, attendance, timetable, results, notices, and fee records.
- **Enrollment and fees:** curriculum-based subject selection, academic-year enrollment history, partial or full tuition payments, and exam registration after full payment, with printable proof.
- **Account security:** role-specific registration checks, hashed passwords, signed-in API access, and sign-in history that stores only the user ID and timestamp.

MySQL/MariaDB stores accounts and enrollment-related records; `school_management_schema.sql` creates the database tables. Some dashboard, timetable, attendance, results, and notice content is currently demonstration data rather than live school records.

## Setup

1. Install Node.js 20 or newer and start **Apache** and **MySQL** in the XAMPP Control Panel.
2. Open `http://localhost/phpmyadmin`.
3. Use phpMyAdmin's server-level **Import** tab (do not select a database first) to import `school_management_schema.sql` from this project. The script creates the `school_management` database if it does not exist, creates the core `roles` and `users` tables, seeds the supported roles, and creates the enrollment, payment, profile-photo, credential, and sign-in-history tables. Its `CREATE TABLE IF NOT EXISTS` statements preserve existing tables and data. Successful logins are recorded with the user ID and timestamp only; passwords and tokens are never stored in the history. For an existing installation, import this schema before starting the updated API (correct the generated year values if your school's academic year differs from the calendar-year mapping):

   ```sql
   ALTER TABLE subject_enrolments ADD COLUMN academic_year VARCHAR(9) NULL AFTER student_user_id;
   UPDATE subject_enrolments
     SET academic_year = CONCAT(YEAR(created_at), '/', YEAR(created_at) + 1)
     WHERE academic_year IS NULL;
   ALTER TABLE subject_enrolments MODIFY academic_year VARCHAR(9) NOT NULL;
   ALTER TABLE subject_enrolments ADD COLUMN exam_registered_at DATETIME NULL AFTER status;
   ALTER TABLE subject_enrolments
     ADD UNIQUE KEY uq_subject_enrolments_student_year (student_user_id, academic_year);
   ```
   Run the `academic_year` steps only if that column is not already present, and add `exam_registered_at` and the unique key only if they are not already present. Resolve any duplicate student/year rows before adding the unique key.
4. Copy `.env.example` to `.env`. For a default local XAMPP setup, `DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_USER=root`, and an empty `DB_PASS` work if MySQL has no root password. If you configured a MySQL password or port in XAMPP, update those values.
   The PHP helper in `src/config/database.php` uses these same `DB_*` settings (environment variables take precedence) and returns a PDO connection:

   ```php
   require_once __DIR__ . '/src/config/database.php';
   $pdo = \SchoolManagement\Database\connect();
   ```

   Manage the `school_management` MySQL database in phpMyAdmin. The project `.htaccess` blocks web access to `.env` files.
5. Set `JWT_SECRET` in `.env` to a unique random string of at least 32 characters. Keep `.env` private; it is excluded from version control.
6. From this project folder, run `npm install`, then `npm start` (or `npm run dev` while developing). The API checks the MySQL connection before listening on port `4000`.
7. Verify the connection at `http://localhost:4000/health`. A successful local setup returns a `database: "connected"` status.

Import `school_management_schema.sql` again after updating the project; its additive `CREATE TABLE IF NOT EXISTS` statements preserve existing data. Signup supports students (admission number and date of birth), teachers (staff number), and one administrator account. The first administrator can register without an invitation code; after that, additional administrator signups are rejected. Parent accounts and the parent portal are not supported; parents should use the student's student-portal credentials provided by the school. Existing parent records are retained, but parent logins and parent-role tokens are rejected. Every account also needs a unique email address and a password of 12–128 characters containing uppercase and lowercase letters, a number, and a symbol. Passwords are stored as salted scrypt hashes, not plaintext. The other dashboard sample content remains demonstration data.

Set `SCHOOL_ACADEMIC_YEAR` in `.env` to the school's current consecutive year range, for example `2026/2027`. Enrollment history saves this value with each registration. Update it at the start of each school year and restart the API.

Students can make partial payments or pay the full balance from the enrollment or School Fees screen. Full payment unlocks `POST /api/enrolment/:enrolmentId/exam-registration`; a successful registration is saved and enables printing the exam-registration proof.

### Common connection issues

- **`ECONNREFUSED`**: Start MySQL in the XAMPP Control Panel and confirm `DB_PORT` matches its configured port.
- **`ER_ACCESS_DENIED_ERROR`**: Check `DB_USER` and `DB_PASS` in `.env`.
- **Unknown database/table**: Import `school_management_schema.sql` through phpMyAdmin's server-level **Import** tab, then confirm `DB_NAME` in `.env` is `school_management`.

## Mobile app

The Expo application is in [`mobile/`](./mobile). Install its dependencies with `cd mobile` followed by `npm install`, copy `mobile/.env.example` to `mobile/.env`, and set `EXPO_PUBLIC_API_URL` to the API address reachable from the device. Start the Expo dev server with `npm start` from `mobile/`.

For a physical phone, use the computer's LAN IP instead of `localhost`; Android emulators can usually reach the host at `http://10.0.2.2:4000`.

The API includes authentication, dashboards, and the curriculum-based enrolment/payment workflow. `GET /api/enrolment/academic-year` returns the configured school year, and each enrollment and history record is tagged with it. Transport and placeholder tuition fee records are not seeded; student fees come from actual subject enrollments. `GET /health` returns the API status and, outside test mode, confirms MySQL connectivity. Unknown routes and unexpected errors use the standard API error response. Each request receives an `X-Request-Id` header.

Student profile photos are school-managed: administrators can set or replace a student's HTTP(S) photo URL with `PUT /api/admin/students/{studentId}/profile-photo` and JSON `{ "photoUrl": "https://school.example.edu/photos/student.jpg" }`. The signed-in student reads their own profile and photo URL from `GET /api/profile/me`. Import the additive schema script to create the `student_profile_photos` table.
