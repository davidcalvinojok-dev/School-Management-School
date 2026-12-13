const cors = require('cors');
const { randomBytes, randomUUID, scrypt: scryptCallback } = require('node:crypto');
const express = require('express');
const helmet = require('helmet');
const jwt = require('jsonwebtoken');
const { promisify } = require('node:util');
const env = require('./config/env');
const pool = require('./config/db');
const errorHandler = require('./middleware/errorHandler');
const notFound = require('./middleware/notFound');
const requestId = require('./middleware/requestId');
const { sendSuccess, sendError } = require('./utils/response');
const HttpError = require('./utils/httpError');
const scrypt = promisify(scryptCallback);

const app = express();
const allowedOrigins = env.CORS_ORIGIN.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const localDevelopmentOriginPattern = /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/;

app.disable('x-powered-by');
app.use(requestId);
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    const isLocalDevelopmentOrigin = env.NODE_ENV !== 'production'
      && origin
      && localDevelopmentOriginPattern.test(origin);
    if (!origin || allowedOrigins.includes(origin) || isLocalDevelopmentOrigin) {
      return callback(null, true);
    }

    return callback(new HttpError(403, 'FORBIDDEN', 'This origin is not allowed.'));
  }
}));
app.use(express.json({ limit: '1mb' }));

const USERS = [
  { id: 'teacher-1', role: 'teacher', email: 'teacher@school.edu', password: 'teacher123', fullName: 'Ravi Patel', name: 'Ravi Patel' },
  { id: 'student-1', role: 'student', email: 'student@school.edu', password: 'student123', fullName: 'Ava Patel', name: 'Ava Patel' },
  { id: 'parent-1', role: 'parent', email: 'parent@school.edu', password: 'parent123', fullName: 'Nina Patel', name: 'Nina Patel' }
];
const ROLE_CREDENTIALS = [];
const STUDENT_PROFILE_PHOTOS = new Map();

const ANNOUNCEMENTS = [
  { id: 'ann-1', title: 'Science fair registration', message: 'Registration closes on Friday.', date: '2026-10-21', status: 'New' },
  { id: 'ann-2', title: 'Parent-teacher conference', message: 'Meet the teaching team on Thursday at 6pm.', date: '2026-10-23', status: 'Upcoming' },
  { id: 'ann-3', title: 'School transport update', message: 'Route 12 will run 15 minutes later today.', date: '2026-10-21', status: 'Updated' }
];

const ATTENDANCE = {
  teacher: [
    { id: 'class-1', title: 'Year 8 Mathematics', subtitle: 'Room 12 • 9:00 AM', status: '96%' },
    { id: 'class-2', title: 'Year 9 Science', subtitle: 'Lab 2 • 10:30 AM', status: '92%' },
    { id: 'class-3', title: 'Year 10 English', subtitle: 'Room 6 • 1:15 PM', status: '98%' }
  ],
  student: [
    { id: 'entry-1', title: 'Mathematics', subtitle: 'Present • 9:00 AM', status: 'Present' },
    { id: 'entry-2', title: 'Science', subtitle: 'Present • 10:30 AM', status: 'Present' },
    { id: 'entry-3', title: 'History', subtitle: 'Absent • 1:15 PM', status: 'Absent' }
  ]
};

const TIMETABLE = {
  teacher: [
    { id: 'slot-1', title: 'Year 8 Mathematics', subject: 'Mathematics', date: 'Today', subtitle: '9:00 AM - 10:00 AM • Room 12' },
    { id: 'slot-2', title: 'Year 9 Science', subject: 'Science', date: 'Today', subtitle: '10:30 AM - 11:30 AM • Lab 2' },
    { id: 'slot-3', title: 'Year 10 English', subject: 'English', date: 'Today', subtitle: '1:15 PM - 2:00 PM • Room 6' }
  ],
  student: [
    { id: 'lesson-1', title: 'Mathematics', subject: 'Mathematics', date: 'Today', subtitle: '9:00 AM - 10:00 AM • Room 12' },
    { id: 'lesson-2', title: 'Science', subject: 'Science', date: 'Today', subtitle: '10:30 AM - 11:30 AM • Lab 2' },
    { id: 'lesson-3', title: 'English', subject: 'English', date: 'Today', subtitle: '1:15 PM - 2:00 PM • Room 6' }
  ]
};

const RESULTS = {
  student: [
    { id: 'result-1', title: 'Mathematics', subtitle: 'Term 1 • 92%', status: 'A' },
    { id: 'result-2', title: 'Science', subtitle: 'Term 1 • 88%', status: 'A-' },
    { id: 'result-3', title: 'English', subtitle: 'Term 1 • 90%', status: 'A' }
  ]
};

const EXAMS = [
  { id: 'exam-1', title: 'Mathematics Quiz', subject: 'Mathematics', subtitle: 'Due 12 Nov', status: 'Pending' },
  { id: 'exam-2', title: 'Science Lab Review', subject: 'Science', subtitle: 'Due 15 Nov', status: 'Pending' }
];
const ENROLMENTS = [];
const isTestEnvironment = env.NODE_ENV === 'test';

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime())
    && date.toISOString().slice(0, 10) === value
    && date <= new Date();
}

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = await scrypt(password, salt, 64);
  return `scrypt:${salt}:${derivedKey.toString('hex')}`;
}

async function verifyPassword(password, storedHash) {
  const [algorithm, salt, hash] = storedHash.split(':');
  if (algorithm !== 'scrypt' || !salt || !hash) {
    return false;
  }
  const expected = Buffer.from(hash, 'hex');
  const actual = await scrypt(password, salt, expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

const ENROLMENT_RULES = {
  'lower-secondary': {
    title: 'Lower Secondary Curriculum (O-Level)',
    levels: {
      'S.1': {
        compulsory: [
          'English Language',
          'Mathematics',
          'Physics',
          'Biology',
          'Chemistry',
          'Geography',
          'History and Political Education',
          'Religious Education',
          'Kiswahili',
          'Entrepreneurship Education',
          'Physical Education'
        ],
        electives: [
          'Agriculture',
          'Information & Communication Technology (ICT)',
          'Literature in English',
          'Art and Design',
          'Performing Arts',
          'Technology and Design',
          'Nutrition and Food Technology',
          'Local Languages',
          'Foreign Languages'
        ],
        electiveCount: 1
      },
      'S.2': {
        compulsory: [
          'English Language',
          'Mathematics',
          'Physics',
          'Biology',
          'Chemistry',
          'Geography',
          'History and Political Education',
          'Religious Education',
          'Kiswahili',
          'Entrepreneurship Education',
          'Physical Education'
        ],
        electives: [
          'Agriculture',
          'Information & Communication Technology (ICT)',
          'Literature in English',
          'Art and Design',
          'Performing Arts',
          'Technology and Design',
          'Nutrition and Food Technology',
          'Local Languages',
          'Foreign Languages'
        ],
        electiveCount: 1
      },
      'S.3': {
        compulsory: [
          'English Language',
          'Mathematics',
          'Physics',
          'Chemistry',
          'Biology',
          'Geography',
          'History and Political Education'
        ],
        electives: [
          'Kiswahili',
          'Entrepreneurship',
          'Physical Education',
          'Religious Education',
          'Agriculture',
          'ICT',
          'Literature',
          'Art',
          'Performing Arts',
          'Technical modules'
        ],
        electiveCount: { min: 2, max: 3 }
      },
      'S.4': {
        compulsory: [
          'English Language',
          'Mathematics',
          'Physics',
          'Chemistry',
          'Biology',
          'Geography',
          'History and Political Education'
        ],
        electives: [
          'Kiswahili',
          'Entrepreneurship',
          'Physical Education',
          'Religious Education',
          'Agriculture',
          'ICT',
          'Literature',
          'Art',
          'Performing Arts',
          'Technical modules'
        ],
        electiveCount: { min: 2, max: 3 }
      }
    }
  },
  'advanced-secondary': {
    title: 'Advanced Secondary Curriculum (A-Level)',
    levels: {
      'A-Level': {
        compulsory: ['General Paper (GP)'],
        subsidiary: [
          'Subsidiary Mathematics',
          'Subsidiary ICT'
        ],
        subsidiaryCount: 1,
        principalGroups: [
          { name: 'PCM', subjects: ['Physics', 'Chemistry', 'Mathematics'] },
          { name: 'PCB', subjects: ['Physics', 'Chemistry', 'Biology'] },
          { name: 'BCM', subjects: ['Biology', 'Chemistry', 'Mathematics'] },
          { name: 'BCA', subjects: ['Biology', 'Chemistry', 'Agriculture'] },
          { name: 'BAG', subjects: ['Biology', 'Agriculture', 'Geography'] },
          { name: 'HEG', subjects: ['History', 'Economics', 'Geography'] },
          { name: 'HEL', subjects: ['History', 'Economics', 'Literature'] },
          { name: 'HED', subjects: ['History', 'Economics', 'Divinity'] },
          { name: 'HGL', subjects: ['History', 'Geography', 'Literature'] },
          { name: 'HEFA', subjects: ['History', 'Economics', 'Fine Art'] },
          { name: 'DEG', subjects: ['Divinity', 'Economics', 'Geography'] },
          { name: 'GEA', subjects: ['Geography', 'Economics', 'Art & Design'] },
          { name: 'LED', subjects: ['Literature', 'Economics', 'Divinity'] },
          { name: 'MEG', subjects: ['Mathematics', 'Economics', 'Geography'] },
          { name: 'METD', subjects: ['Mathematics', 'Economics', 'Tech Design'] },
          { name: 'MEntE', subjects: ['Mathematics', 'Entrepreneurship', 'Economics'] },
          { name: 'MEntA', subjects: ['Mathematics', 'Entrepreneurship', 'Art'] },
          { name: 'PEM', subjects: ['Physics', 'Economics', 'Mathematics'] },
          { name: 'PAM', subjects: ['Physics', 'Agriculture', 'Mathematics'] },
          { name: 'PMCs', subjects: ['Physics', 'Mathematics', 'Chemistry'] }
        ],
        principalCount: 3
      }
    }
  }
};

function validateEnrollmentSelection({ curriculum, level, subjects }) {
  const program = ENROLMENT_RULES[curriculum];
  if (!program) {
    return { valid: false, errors: ['Unsupported curriculum selected.'] };
  }

  const levelConfig = program.levels[level];
  if (!levelConfig) {
    return { valid: false, errors: ['The selected class level is not available.'] };
  }

  const selected = Array.isArray(subjects) ? subjects.map((subject) => String(subject).trim()).filter(Boolean) : [];
  const errors = [];

  if (curriculum === 'lower-secondary') {
    const compulsory = levelConfig.compulsory || [];
    const requiredElectives = levelConfig.electiveCount;
    const electives = levelConfig.electives || [];

    for (const subject of compulsory) {
      if (!selected.includes(subject)) {
        errors.push(`${subject} is required for ${level}.`);
      }
    }

    const chosenElectives = selected.filter((subject) => electives.includes(subject));
    if (typeof requiredElectives === 'number' && chosenElectives.length !== requiredElectives) {
      errors.push(`Choose exactly ${requiredElectives} elective subject${requiredElectives === 1 ? '' : 's'} for ${level}.`);
    }

    if (typeof requiredElectives === 'object') {
      const { min, max } = requiredElectives;
      if (chosenElectives.length < min || chosenElectives.length > max) {
        errors.push(`Choose between ${min} and ${max} elective subjects for ${level}.`);
      }
    }
  }

  if (curriculum === 'advanced-secondary') {
    const principalGroups = levelConfig.principalGroups || [];
    const selectedPrincipals = selected.filter((subject) => principalGroups.some((group) => group.subjects.includes(subject)));
    const group = principalGroups.find((entry) => entry.subjects.every((subject) => selected.includes(subject)));

    if (selectedPrincipals.length !== levelConfig.principalCount) {
      errors.push(`Choose exactly ${levelConfig.principalCount} principal subjects.`);
    }

    if (!group) {
      errors.push('The three principal subjects must match one of the approved A-Level combinations.');
    }

    if (!selected.includes('General Paper (GP)')) {
      errors.push('General Paper (GP) is compulsory for all A-Level learners.');
    }

    const hasMath = selected.includes('Mathematics');
    const hasPhysics = selected.includes('Physics');
    const hasPrincipalMath = principalGroups.some((entry) => entry.subjects.includes('Mathematics') && entry.subjects.every((subject) => selected.includes(subject)));

    if (hasPhysics && !hasMath && !selected.includes('Subsidiary Mathematics')) {
      errors.push('Students taking Physics without Principal Mathematics must take Subsidiary Mathematics.');
    }

    if (!hasPhysics && !hasPrincipalMath && !selected.includes('Subsidiary ICT')) {
      errors.push('Arts or non-mathematics combinations require Subsidiary ICT.');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    program: program.title,
    level,
    requiredSubjects: program.levels[level].compulsory || []
  };
}

function buildEnrollmentFee({ curriculum, level, subjects }) {
  const baseFee = curriculum === 'advanced-secondary' ? 200000 : 150000;
  const subjectCount = Array.isArray(subjects) ? subjects.length : 0;
  return baseFee + (subjectCount * 15000);
}

const LOOKUPS = {
  students: [
    { id: 'student-1', name: 'Ava Patel', className: 'Grade 8A' },
    { id: 'student-2', name: 'Leo Patel', className: 'Grade 5B' }
  ],
  teachers: [
    { id: 'teacher-1', name: 'Ravi Patel', subject: 'Mathematics' },
    { id: 'teacher-2', name: 'Mia Green', subject: 'Science' }
  ],
  classes: [
    { id: 'class-1', name: 'Grade 8A', room: 'Room 12' },
    { id: 'class-2', name: 'Grade 5B', room: 'Room 3' }
  ]
};

function authTokenFor(user) {
  return jwt.sign({ sub: user.id, role: user.role, email: user.email }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN
  });
}

function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return next(new HttpError(401, 'UNAUTHORIZED', 'Authentication is required.'));
  }

  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    if (!['admin', 'teacher', 'student'].includes(payload.role)) {
      return next(new HttpError(403, 'FORBIDDEN', 'This account role is no longer supported. Sign in with a student account.'));
    }
    req.user = {
      sub: payload.sub,
      role: payload.role,
      email: payload.email
    };
    return next();
  } catch (error) {
    return next(new HttpError(401, 'UNAUTHORIZED', 'Your session is invalid or expired.'));
  }
}

function getDashboardData(role) {
  if (role === 'admin') {
    return {
      activeStudents: 128,
      activeTeachers: 42,
      todayClasses: 18,
      pendingMarks: 27,
      latestResults: 5,
      latestAnnouncements: ANNOUNCEMENTS.slice(0, 2),
      todaySchedule: TIMETABLE.teacher.slice(0, 2)
    };
  }

  if (role === 'teacher') {
    return {
      todayClasses: 3,
      pendingMarks: 12,
      latestAnnouncements: ANNOUNCEMENTS.slice(0, 2),
      todaySchedule: TIMETABLE.teacher
    };
  }

  if (role === 'student') {
    return {
      attendanceRate: '94%',
      latestResults: RESULTS.student.slice(0, 2),
      latestAnnouncements: ANNOUNCEMENTS.slice(0, 2),
      todaySchedule: TIMETABLE.student
    };
  }

  return {};
}

app.get('/health', async (req, res) => {
  if (!isTestEnvironment) {
    await pool.query('SELECT 1');
  }
  return sendSuccess(res, {
    status: 'ok',
    ...(isTestEnvironment ? {} : { database: 'connected' })
  });
});

app.post('/api/auth/register', async (req, res, next) => {
  const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const role = typeof req.body?.role === 'string' ? req.body.role : 'student';
  const admissionNo = typeof req.body?.admissionNo === 'string' ? req.body.admissionNo.trim().toUpperCase() : '';
  const dateOfBirth = typeof req.body?.dateOfBirth === 'string' ? req.body.dateOfBirth.trim() : '';
  const staffNo = typeof req.body?.staffNo === 'string' ? req.body.staffNo.trim().toUpperCase() : '';
  if (!fullName || !email || !password) {
    return next(new HttpError(400, 'VALIDATION_ERROR', 'Full name, email, and password are required.'));
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return next(new HttpError(400, 'VALIDATION_ERROR', 'Enter a valid email address.'));
  }
  if (
    password.length < 12
    || password.length > 128
    || !/[a-z]/.test(password)
    || !/[A-Z]/.test(password)
    || !/\d/.test(password)
    || !/[^A-Za-z0-9\s]/.test(password)
  ) {
    return next(new HttpError(
      400,
      'VALIDATION_ERROR',
      'Use a password with 12–128 characters, including uppercase and lowercase letters, a number, and a symbol.'
    ));
  }

  if (!['admin', 'teacher', 'student'].includes(role)) {
    return next(new HttpError(400, 'VALIDATION_ERROR', 'Select a valid account role.'));
  }
  if (
    (role === 'student' && (!admissionNo || admissionNo.length > 30 || !isValidDate(dateOfBirth)))
    || (role === 'teacher' && (!staffNo || staffNo.length > 30))
  ) {
    return next(new HttpError(400, 'VALIDATION_ERROR', 'Enter the required credentials for the selected account type.'));
  }

  let newUser;
  if (isTestEnvironment) {
    if (role === 'admin' && USERS.some((candidate) => candidate.role === 'admin')) {
      return next(new HttpError(409, 'ADMIN_ALREADY_REGISTERED', 'An administrator account has already been created.'));
    }
    if (USERS.some((candidate) => candidate.email.toLowerCase() === email.toLowerCase())) {
      return next(new HttpError(409, 'USER_EXISTS', 'An account with this email already exists.'));
    }
    if (
      (role === 'student' && ROLE_CREDENTIALS.some((credential) => credential.admissionNo === admissionNo))
      || (role === 'teacher' && ROLE_CREDENTIALS.some((credential) => credential.staffNo === staffNo))
    ) {
      return next(new HttpError(409, 'USER_EXISTS', 'The email address or school identifier is already registered.'));
    }
    newUser = {
      id: `user-${Date.now()}`,
      role,
      email,
      password,
      fullName,
      name: fullName
    };
    USERS.push(newUser);
    ROLE_CREDENTIALS.push({
      userId: newUser.id,
      role,
      ...(role === 'student' ? { admissionNo, dateOfBirth } : {}),
      ...(role === 'teacher' ? { staffNo } : {})
    });
  } else {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      if (role === 'admin') {
        await connection.execute(
          "SELECT id FROM roles WHERE LOWER(name) = 'admin' FOR UPDATE"
        );
        const [admins] = await connection.execute(
          `SELECT u.id
           FROM users u
           JOIN roles r ON r.id = u.role_id
           WHERE LOWER(r.name) = 'admin'
           LIMIT 1`
        );
        if (admins.length > 0) {
          throw new HttpError(409, 'ADMIN_ALREADY_REGISTERED', 'An administrator account has already been created.');
        }
      }
      const passwordHash = await hashPassword(password);
      const [result] = await connection.execute(
        `INSERT INTO users (full_name, email, password_hash, role_id, status)
         SELECT ?, ?, ?, id, 'active' FROM roles WHERE LOWER(name) = ?`,
        [fullName, email, passwordHash, role]
      );
      if (result.affectedRows !== 1) {
        throw new Error(`The ${role} role is missing from the roles table.`);
      }
      newUser = { id: String(result.insertId), role, email, fullName, name: fullName };
      await connection.execute(
        `INSERT INTO user_role_credentials (
           user_id, role, student_admission_no, student_date_of_birth,
           teacher_staff_no
         ) VALUES (?, ?, ?, ?, ?)`,
        [
          result.insertId,
          role,
          role === 'student' ? admissionNo : null,
          role === 'student' ? dateOfBirth : null,
          role === 'teacher' ? staffNo : null
        ]
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      if (error.code === 'ER_DUP_ENTRY') {
        return next(new HttpError(409, 'USER_EXISTS', 'The email address or school identifier is already registered.'));
      }
      if (error.code === 'ER_NO_REFERENCED_ROW_2') {
        return next(new HttpError(400, 'INVALID_ROLE_CREDENTIAL', 'The student admission number was not found.'));
      }
      return next(error);
    } finally {
      connection.release();
    }
  }

  const token = authTokenFor(newUser);

  return sendSuccess(res, {
    token,
    user: {
      id: newUser.id,
      role: newUser.role,
      email: newUser.email,
      fullName: newUser.fullName
    }
  });
});

app.post('/api/auth/login', async (req, res, next) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    return next(new HttpError(400, 'VALIDATION_ERROR', 'Email and password are required.'));
  }

  let user;
  let validPassword = false;
  if (isTestEnvironment) {
    user = USERS.find((candidate) => candidate.email.toLowerCase() === email.toLowerCase());
    validPassword = Boolean(user && user.password === password);
  } else {
    const [users] = await pool.execute(
      `SELECT u.id, LOWER(r.name) AS role, u.email, u.full_name AS fullName,
              u.password_hash
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.email = ? AND u.status = 'active'
       LIMIT 1`,
      [email]
    );
    user = users[0];
    validPassword = Boolean(user && await verifyPassword(password, user.password_hash));
    if (user) {
      user.id = String(user.id);
      user.name = user.fullName;
    }
  }
  if (!validPassword) {
    return next(new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.'));
  }
  if (!['admin', 'teacher', 'student'].includes(user.role)) {
    return next(new HttpError(403, 'UNSUPPORTED_ACCOUNT_ROLE', 'Parent accounts are no longer supported. Use the student account credentials provided by the school.'));
  }

  if (!isTestEnvironment) {
    await pool.execute(
      'INSERT INTO user_sign_in_history (user_id) VALUES (?)',
      [user.id]
    );
  }

  const token = authTokenFor(user);

  return sendSuccess(res, {
    token,
    user: {
      id: user.id,
      role: user.role,
      email: user.email,
      fullName: user.fullName
    }
  });
});

app.post('/api/auth/logout', authRequired, (req, res) => sendSuccess(res, { status: 'ok' }));

app.get('/api/profile/me', authRequired, async (req, res, next) => {
  if (req.user.role !== 'student') {
    return next(new HttpError(403, 'FORBIDDEN', 'Only student accounts have student profile photos.'));
  }

  if (isTestEnvironment) {
    const student = USERS.find((user) => String(user.id) === String(req.user.sub));
    return sendSuccess(res, {
      profile: {
        studentId: String(req.user.sub),
        name: student?.fullName ?? student?.name ?? 'Student',
        photoUrl: STUDENT_PROFILE_PHOTOS.get(String(req.user.sub)) ?? null
      }
    });
  }

  const [rows] = await pool.execute(
    `SELECT u.id AS studentId, u.full_name AS name, p.photo_url AS photoUrl
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN student_profile_photos p ON p.student_user_id = u.id
     WHERE u.id = ? AND LOWER(r.name) = 'student'
     LIMIT 1`,
    [req.user.sub]
  );
  if (!rows.length) {
    return next(new HttpError(404, 'NOT_FOUND', 'The student profile was not found.'));
  }

  return sendSuccess(res, {
    profile: {
      studentId: String(rows[0].studentId),
      name: rows[0].name,
      photoUrl: rows[0].photoUrl
    }
  });
});

app.put('/api/admin/students/:studentId/profile-photo', authRequired, async (req, res, next) => {
  if (req.user.role !== 'admin') {
    return next(new HttpError(403, 'FORBIDDEN', 'Only administrators can update student profile photos.'));
  }

  const photoUrl = typeof req.body?.photoUrl === 'string' ? req.body.photoUrl.trim() : '';
  let parsedUrl;
  try {
    parsedUrl = new URL(photoUrl);
  } catch {
    return next(new HttpError(400, 'VALIDATION_ERROR', 'Enter a valid profile photo URL.'));
  }
  if (photoUrl.length > 2048 || !['http:', 'https:'].includes(parsedUrl.protocol)) {
    return next(new HttpError(400, 'VALIDATION_ERROR', 'Profile photo URLs must use HTTP or HTTPS and be at most 2048 characters.'));
  }

  if (isTestEnvironment) {
    const student = USERS.find((user) => String(user.id) === String(req.params.studentId) && user.role === 'student');
    if (!student) {
      return next(new HttpError(404, 'NOT_FOUND', 'The student account was not found.'));
    }
    STUDENT_PROFILE_PHOTOS.set(String(req.params.studentId), photoUrl);
  } else {
    const [students] = await pool.execute(
      `SELECT u.id
       FROM users u JOIN roles r ON r.id = u.role_id
       WHERE u.id = ? AND LOWER(r.name) = 'student'
       LIMIT 1`,
      [req.params.studentId]
    );
    if (!students.length) {
      return next(new HttpError(404, 'NOT_FOUND', 'The student account was not found.'));
    }
    await pool.execute(
      `INSERT INTO student_profile_photos (student_user_id, photo_url)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE photo_url = VALUES(photo_url)`,
      [req.params.studentId, photoUrl]
    );
  }

  return sendSuccess(res, {
    studentId: String(req.params.studentId),
    photoUrl
  });
});

app.get('/api/dashboard/:role', authRequired, (req, res, next) => {
  const requestedRole = String(req.params.role || '').toLowerCase();
  if (!['admin', 'teacher', 'student'].includes(requestedRole)) {
    return next(new HttpError(400, 'BAD_REQUEST', 'Unsupported dashboard role.'));
  }

  return sendSuccess(res, getDashboardData(requestedRole));
});

app.get('/api/attendance/classes', authRequired, (req, res) => sendSuccess(res, { items: ATTENDANCE.teacher }));

app.get('/api/attendance/me', authRequired, (req, res) => sendSuccess(res, { items: ATTENDANCE.student }));

app.get('/api/timetable/teacher', authRequired, (req, res) => sendSuccess(res, { entries: TIMETABLE.teacher }));

app.get('/api/timetable/today', authRequired, (req, res) => sendSuccess(res, { entries: TIMETABLE.student }));

app.get('/api/exams/pending', authRequired, (req, res) => sendSuccess(res, { items: EXAMS }));

app.get('/api/results/me', authRequired, (req, res) => sendSuccess(res, { results: RESULTS.student }));

app.get('/api/fees/me', authRequired, (req, res) => {
  if (req.user.role !== 'student') {
    return sendError(res, 'FORBIDDEN', 'Only student accounts can access student fee records.', 403);
  }
  return sendSuccess(res, { items: [] });
});

app.get('/api/announcements/mine', authRequired, (req, res) => sendSuccess(res, { announcements: ANNOUNCEMENTS }));

app.get('/api/mobile/admin/lookups', authRequired, (req, res) => sendSuccess(res, LOOKUPS));

app.get('/api/enrolment/options', authRequired, (req, res) => {
  const options = Object.entries(ENROLMENT_RULES).map(([curriculum, data]) => ({
    curriculum,
    title: data.title,
    levels: Object.keys(data.levels)
  }));
  return sendSuccess(res, { options });
});

app.get('/api/enrolment/academic-year', authRequired, (req, res) => {
  return sendSuccess(res, { academicYear: env.SCHOOL_ACADEMIC_YEAR });
});

app.get('/api/enrolment/options/:curriculum/:level', authRequired, (req, res, next) => {
  const { curriculum, level } = req.params;
  const program = ENROLMENT_RULES[curriculum];

  if (!program) {
    return next(new HttpError(404, 'NOT_FOUND', 'The requested curriculum is not available.'));
  }

  const config = program.levels[level];
  if (!config) {
    return next(new HttpError(404, 'NOT_FOUND', 'The requested level is not available.'));
  }

  return sendSuccess(res, {
    curriculum,
    title: program.title,
    level,
    compulsory: config.compulsory || [],
    electives: config.electives || [],
    subsidiary: config.subsidiary || [],
    principalGroups: config.principalGroups || [],
    electiveCount: config.electiveCount || null,
    principalCount: config.principalCount || null
  });
});

app.post('/api/enrolment/validate', authRequired, (req, res, next) => {
  const curriculum = typeof req.body?.curriculum === 'string' ? req.body.curriculum : '';
  const level = typeof req.body?.level === 'string' ? req.body.level : '';
  const subjects = Array.isArray(req.body?.subjects) ? req.body.subjects : [];

  if (!curriculum || !level) {
    return next(new HttpError(400, 'VALIDATION_ERROR', 'Curriculum and class level are required.'));
  }

  const result = validateEnrollmentSelection({ curriculum, level, subjects });
  return result.valid
    ? sendSuccess(res, { curriculum, level, valid: true, message: 'Enrollment choice is valid.' })
    : sendError(res, 'INVALID_ENROLMENT', result.errors.join(' '), 400);
});

app.post('/api/enrolment/register', authRequired, async (req, res, next) => {
  const studentId = typeof req.body?.studentId === 'string' ? req.body.studentId.trim() : '';
  const curriculum = typeof req.body?.curriculum === 'string' ? req.body.curriculum : '';
  const level = typeof req.body?.level === 'string' ? req.body.level : '';
  const subjects = Array.isArray(req.body?.subjects) ? req.body.subjects : [];

  if (!studentId) {
    return next(new HttpError(400, 'VALIDATION_ERROR', 'Student ID is required.'));
  }
  if (req.user.role === 'student' && studentId !== String(req.user.sub)) {
    return next(new HttpError(403, 'FORBIDDEN', 'Students can only create their own enrolment.'));
  }

  if (isTestEnvironment) {
    const existing = ENROLMENTS.find((item) =>
      item.studentId === studentId && item.academicYear === env.SCHOOL_ACADEMIC_YEAR
    );
    if (existing) {
      return next(new HttpError(409, 'ALREADY_ENROLLED', `An enrollment already exists for ${env.SCHOOL_ACADEMIC_YEAR}.`));
    }
  } else {
    const [existing] = await pool.execute(
      'SELECT id FROM subject_enrolments WHERE student_user_id = ? AND academic_year = ? LIMIT 1',
      [studentId, env.SCHOOL_ACADEMIC_YEAR]
    );
    if (existing.length) {
      return next(new HttpError(409, 'ALREADY_ENROLLED', `An enrollment already exists for ${env.SCHOOL_ACADEMIC_YEAR}.`));
    }
  }

  const result = validateEnrollmentSelection({ curriculum, level, subjects });
  if (!result.valid) {
    return sendError(res, 'INVALID_ENROLMENT', result.errors.join(' '), 400);
  }

  const fee = buildEnrollmentFee({ curriculum, level, subjects });
  let enrolment;
  if (isTestEnvironment) {
    enrolment = {
      id: `enrol-${ENROLMENTS.length + 1}`,
      studentId,
      academicYear: env.SCHOOL_ACADEMIC_YEAR,
      curriculum,
      level,
      subjects,
      status: 'pending_payment',
      examRegisteredAt: null,
      fee,
      createdAt: new Date().toISOString()
    };
    ENROLMENTS.push(enrolment);
  } else {
    const id = randomUUID();
    try {
      await pool.execute(
        `INSERT INTO subject_enrolments
          (id, student_user_id, academic_year, curriculum, class_level, subjects, fee, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending_payment')`,
        [id, studentId, env.SCHOOL_ACADEMIC_YEAR, curriculum, level, JSON.stringify(subjects), fee]
      );
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') {
        return next(new HttpError(409, 'ALREADY_ENROLLED', `An enrollment already exists for ${env.SCHOOL_ACADEMIC_YEAR}.`));
      }
      throw error;
    }
    enrolment = {
      id,
      studentId,
      academicYear: env.SCHOOL_ACADEMIC_YEAR,
      curriculum,
      level,
      subjects,
      status: 'pending_payment',
      examRegisteredAt: null,
      fee,
      createdAt: new Date().toISOString()
    };
  }

  return sendSuccess(res, {
    enrolment,
    message: 'Enrollment saved. Complete payment to finalize the registration.'
  });
});

app.post('/api/enrolment/payments/:enrolmentId/confirm', authRequired, async (req, res, next) => {
  const enrolmentId = String(req.params.enrolmentId || '');
  const amount = Number(req.body?.amount ?? 0);

  if (!Number.isFinite(amount) || amount <= 0) {
    return next(new HttpError(400, 'VALIDATION_ERROR', 'A valid payment amount is required.'));
  }

  const paymentMethod = typeof req.body?.method === 'string' ? req.body.method : 'cash';
  if (isTestEnvironment) {
    const enrolment = ENROLMENTS.find((item) => item.id === enrolmentId);
    if (!enrolment) {
      return next(new HttpError(404, 'NOT_FOUND', 'The enrollment record was not found.'));
    }
    if (req.user.role === 'student' && enrolment.studentId !== String(req.user.sub)) {
      return next(new HttpError(403, 'FORBIDDEN', 'Students can only pay for their own enrolment.'));
    }
    const amountPaid = Number(enrolment.amountPaid ?? 0);
    const balance = Math.max(0, enrolment.fee - amountPaid);
    if (enrolment.status !== 'pending_payment' || balance === 0) {
      return next(new HttpError(409, 'ALREADY_ENROLLED', 'This enrollment has already been fully paid.'));
    }
    if (amount > balance) {
      return sendError(res, 'PAYMENT_EXCEEDS_BALANCE', `Payment cannot exceed the remaining balance of ${balance}.`, 400);
    }

    const paidAt = new Date().toISOString();
    const newAmountPaid = amountPaid + amount;
    enrolment.amountPaid = newAmountPaid;
    enrolment.status = newAmountPaid >= enrolment.fee ? 'enrolled' : 'pending_payment';
    enrolment.paidAt = enrolment.status === 'enrolled' ? paidAt : null;
    enrolment.payments = [...(enrolment.payments ?? []), { amount, method: paymentMethod, paidAt }];
    return sendSuccess(res, {
      enrolment,
      message: enrolment.status === 'enrolled'
        ? 'Payment received in full. Student is now enrolled in the selected subjects.'
        : `Partial payment received. Remaining balance: ${Math.max(0, enrolment.fee - newAmountPaid)}.`
    });
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      `SELECT id, student_user_id AS studentId, academic_year AS academicYear, curriculum, class_level AS level,
              subjects, status, fee, amount_paid AS amountPaid, created_at AS createdAt
       FROM subject_enrolments WHERE id = ? FOR UPDATE`,
      [enrolmentId]
    );
    const enrolment = rows[0];
    if (!enrolment) {
      throw new HttpError(404, 'NOT_FOUND', 'The enrollment record was not found.');
    }
    enrolment.studentId = String(enrolment.studentId);
    enrolment.subjects = typeof enrolment.subjects === 'string'
      ? JSON.parse(enrolment.subjects)
      : enrolment.subjects;
    enrolment.fee = Number(enrolment.fee);
    enrolment.amountPaid = enrolment.amountPaid === null ? 0 : Number(enrolment.amountPaid);
    enrolment.createdAt = new Date(enrolment.createdAt).toISOString();
    if (req.user.role === 'student' && enrolment.studentId !== String(req.user.sub)) {
      throw new HttpError(403, 'FORBIDDEN', 'Students can only pay for their own enrolment.');
    }

    const balance = Math.max(0, enrolment.fee - enrolment.amountPaid);
    if (enrolment.status !== 'pending_payment' || balance === 0) {
      throw new HttpError(409, 'ALREADY_ENROLLED', 'This enrollment has already been fully paid.');
    }
    if (amount > balance) {
      throw new HttpError(400, 'PAYMENT_EXCEEDS_BALANCE', `Payment cannot exceed the remaining balance of ${balance}.`);
    }

    const paidAt = new Date().toISOString();
    enrolment.amountPaid += amount;
    enrolment.status = enrolment.amountPaid >= enrolment.fee ? 'enrolled' : 'pending_payment';
    enrolment.paidAt = enrolment.status === 'enrolled' ? paidAt : null;
    await connection.execute(
      `UPDATE subject_enrolments
       SET amount_paid = ?, status = ?, paid_at = ?
       WHERE id = ?`,
      [enrolment.amountPaid, enrolment.status, enrolment.paidAt?.slice(0, 19).replace('T', ' ') ?? null, enrolmentId]
    );
    await connection.execute(
      'INSERT INTO subject_enrolment_payments (subject_enrolment_id, amount, method, status) VALUES (?, ?, ?, ?)',
      [enrolmentId, amount, paymentMethod, 'confirmed']
    );
    await connection.commit();

    return sendSuccess(res, {
      enrolment,
      message: enrolment.status === 'enrolled'
        ? 'Payment received in full. Student is now enrolled in the selected subjects.'
        : `Partial payment received. Remaining balance: ${Math.max(0, enrolment.fee - enrolment.amountPaid)}.`
    });
  } catch (error) {
    await connection.rollback();
    return next(error);
  } finally {
    connection.release();
  }
});

app.post('/api/enrolment/:enrolmentId/exam-registration', authRequired, async (req, res, next) => {
  const enrolmentId = String(req.params.enrolmentId || '');
  if (isTestEnvironment) {
    const enrolment = ENROLMENTS.find((item) => item.id === enrolmentId);
    if (!enrolment) {
      return next(new HttpError(404, 'NOT_FOUND', 'The enrollment record was not found.'));
    }
    if (req.user.role === 'student' && enrolment.studentId !== String(req.user.sub)) {
      return next(new HttpError(403, 'FORBIDDEN', 'Students can only register for exams using their own enrollment.'));
    }
    if (enrolment.status !== 'enrolled' || Number(enrolment.amountPaid ?? 0) < enrolment.fee) {
      return next(new HttpError(409, 'PAYMENT_REQUIRED', 'Full payment is required before registering for exams.'));
    }
    if (!enrolment.examRegisteredAt) {
      enrolment.examRegisteredAt = new Date().toISOString();
    }
    return sendSuccess(res, {
      enrolment,
      message: 'Exam registration is complete. Print the registration proof for exam entry.'
    });
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      `SELECT id, student_user_id AS studentId, academic_year AS academicYear, curriculum,
              class_level AS level, subjects, status, fee, amount_paid AS amountPaid,
              exam_registered_at AS examRegisteredAt, created_at AS createdAt, paid_at AS paidAt
       FROM subject_enrolments WHERE id = ? FOR UPDATE`,
      [enrolmentId]
    );
    const enrolment = rows[0];
    if (!enrolment) {
      throw new HttpError(404, 'NOT_FOUND', 'The enrollment record was not found.');
    }
    enrolment.studentId = String(enrolment.studentId);
    enrolment.subjects = typeof enrolment.subjects === 'string'
      ? JSON.parse(enrolment.subjects)
      : enrolment.subjects;
    enrolment.fee = Number(enrolment.fee);
    enrolment.amountPaid = enrolment.amountPaid === null ? 0 : Number(enrolment.amountPaid);
    enrolment.createdAt = new Date(enrolment.createdAt).toISOString();
    enrolment.paidAt = enrolment.paidAt ? new Date(enrolment.paidAt).toISOString() : null;
    enrolment.examRegisteredAt = enrolment.examRegisteredAt
      ? new Date(enrolment.examRegisteredAt).toISOString()
      : null;
    if (req.user.role === 'student' && enrolment.studentId !== String(req.user.sub)) {
      throw new HttpError(403, 'FORBIDDEN', 'Students can only register for exams using their own enrollment.');
    }
    if (enrolment.status !== 'enrolled' || enrolment.amountPaid < enrolment.fee) {
      throw new HttpError(409, 'PAYMENT_REQUIRED', 'Full payment is required before registering for exams.');
    }
    if (!enrolment.examRegisteredAt) {
      enrolment.examRegisteredAt = new Date().toISOString();
      await connection.execute(
        'UPDATE subject_enrolments SET exam_registered_at = ? WHERE id = ?',
        [enrolment.examRegisteredAt.slice(0, 19).replace('T', ' '), enrolmentId]
      );
    }
    await connection.commit();
    return sendSuccess(res, {
      enrolment,
      message: 'Exam registration is complete. Print the registration proof for exam entry.'
    });
  } catch (error) {
    await connection.rollback();
    return next(error);
  } finally {
    connection.release();
  }
});

app.get('/api/enrolment/my', authRequired, async (req, res) => {
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : null;
  const requestedStudentId = req.user.role === 'admin'
    ? (studentId || null)
    : String(req.user.sub);
  let entries;
  if (isTestEnvironment) {
    entries = requestedStudentId
      ? ENROLMENTS.filter((item) => item.studentId === requestedStudentId)
      : ENROLMENTS;
  } else {
    const [rows] = requestedStudentId
      ? await pool.execute(
        `SELECT id, student_user_id AS studentId, academic_year AS academicYear, curriculum, class_level AS level,
                subjects, status, fee, amount_paid AS amountPaid, exam_registered_at AS examRegisteredAt,
                created_at AS createdAt, paid_at AS paidAt
         FROM subject_enrolments WHERE student_user_id = ? ORDER BY created_at DESC`,
        [requestedStudentId]
      )
      : await pool.execute(
        `SELECT id, student_user_id AS studentId, academic_year AS academicYear, curriculum, class_level AS level,
                subjects, status, fee, amount_paid AS amountPaid, exam_registered_at AS examRegisteredAt,
                created_at AS createdAt, paid_at AS paidAt
         FROM subject_enrolments ORDER BY created_at DESC`
      );
    entries = rows.map((row) => ({
      ...row,
      studentId: String(row.studentId),
      subjects: typeof row.subjects === 'string' ? JSON.parse(row.subjects) : row.subjects,
      fee: Number(row.fee),
      amountPaid: row.amountPaid === null ? null : Number(row.amountPaid),
      examRegisteredAt: row.examRegisteredAt ? new Date(row.examRegisteredAt).toISOString() : null,
      createdAt: new Date(row.createdAt).toISOString(),
      paidAt: row.paidAt ? new Date(row.paidAt).toISOString() : null
    }));
  }

  return sendSuccess(res, { items: entries });
});

app.use(notFound);
app.use(errorHandler);

module.exports = app;
