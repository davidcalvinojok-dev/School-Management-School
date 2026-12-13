# School Management mobile app

Expo SDK 58 preview, React Native and TypeScript mobile client for the School Management System.

The current npm registry only publishes SDK 58 prerelease packages, so this app uses Expo `58.0.0-preview.3` and React Native `0.88.0-rc.0`. This is not a stable SDK release; use an Expo Go build compatible with SDK 58, or a development build if Expo Go rejects the preview runtime. The mobile `.npmrc` enables legacy peer resolution for these prerelease dependency ranges.

## Run

1. Install Node.js 20 or newer.
2. In this directory run `npm install`.
3. Copy `.env.example` to `.env`; set `EXPO_PUBLIC_API_URL` to the API URL reachable from your device.
4. Start with `npm start`, then open the project in Expo Go or a development build.

Run `npm run typecheck` and `npm run lint` to validate changes.

Use the computer's LAN address for a physical phone. Android emulators commonly reach the host at `http://10.0.2.2:4000`; iOS simulators can generally use `http://localhost:4000`.

## Included

- Validated email/password sign-in, secure token storage on native devices, automatic sign-out after an API `401`, and sign-out action.
- Public account registration with role-specific credentials (student admission number and date of birth, and staff number for teachers), normalized unique email addresses, and strong individual passwords. The first administrator can register without an invitation code; further administrator registrations are rejected. Parent accounts are not supported; parents should use the student's student-portal credentials provided by the school.
- Role-based tabs for Teachers, Students, and Admin; administrators also have teacher workspace tabs for today's dashboard, attendance, marks, and timetable. Includes a dark-mode toggle and offline banner. Students can view their own fee records from the student portal.
- Student enrollment with subject selection, year-by-year history, partial or full tuition payments, saved exam registration after full payment, and printable exam-registration proof. Transport fees are not listed.
- Dashboard, attendance, timetable, results, fee, marks, notices, and quick-lookup views with pull-to-refresh, loading, empty, and error states.
- Inter / Poppins typography, shared light/dark design tokens, Axios API client, and React Query.

## API response contract

The sign-in request is `POST /api/auth/login` with `{ "email", "password" }`. A successful response must use the standard envelope and include:

```json
{
  "success": true,
  "data": {
    "token": "JWT",
    "user": {
      "id": "user-id",
      "role": "teacher",
      "email": "teacher@example.com",
      "fullName": "Teacher Name"
    }
  }
}
```

The client also calls `POST /api/auth/logout`, `GET /api/dashboard/{role}`, `GET /api/attendance/classes`, `GET /api/attendance/me`, `GET /api/timetable/teacher`, `GET /api/timetable/today`, `GET /api/exams/pending`, `GET /api/results/me`, `GET /api/fees/me`, `GET /api/announcements/mine`, and `GET /api/mobile/admin/lookups` as appropriate to the signed-in role. The `/api/fees/me` endpoint returns the signed-in student's own fee records. List responses should be arrays or objects containing `items`, `results`, `announcements`, or `entries`. Dashboard summaries may include `activeStudents`, `activeTeachers`, `todayClasses`, `pendingMarks`, `attendanceRate`, `latestResults`, `latestAnnouncements`, `todaySchedule`, and `notices`.

The API currently includes authentication, role-based dashboards, curriculum-based enrolment/payment routes, `GET /api/enrolment/academic-year` for the configured school year, and `GET /api/enrolment/my` for the signed-in student's year-tagged registration history. Full payment unlocks `POST /api/enrolment/:enrolmentId/exam-registration`; successful exam registration is saved and unlocks printing its proof. Parents must use the student account credentials issued by the school; old parent accounts and tokens are denied without deleting their stored records.
