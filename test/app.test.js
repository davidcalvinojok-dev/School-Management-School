process.env.NODE_ENV = 'test';
process.env.DB_HOST = '127.0.0.1';
process.env.DB_PORT = '3306';
process.env.DB_USER = 'test';
process.env.DB_PASS = '';
process.env.DB_NAME = 'school_management_test';
process.env.JWT_SECRET = 'test-secret-that-is-long-enough-to-pass-validation';
process.env.SCHOOL_ACADEMIC_YEAR = '2026/2027';

const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const app = require('../src/app');

describe('HTTP foundation', () => {
  let server;
  let baseUrl;
  let token;

  before(async () => {
    server = app.listen(0);
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student@school.edu', password: 'student123' })
    });
    const loginBody = await loginResponse.json();
    token = loginBody.data.token;
  });

  after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  });

  it('returns a standard success response from the health endpoint', async () => {
    const response = await fetch(`${baseUrl}/health`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(body, {
      success: true,
      data: { status: 'ok' }
    });
    assert.ok(response.headers.get('x-request-id'));
  });

  it('returns a standard not-found response for unknown routes', async () => {
    const response = await fetch(`${baseUrl}/missing`);
    const body = await response.json();

    assert.equal(response.status, 404);
    assert.deepEqual(body, {
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'The requested resource was not found.'
      }
    });
  });

  it('allows localhost web development origins on Expo ports', async () => {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://localhost:8083',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type'
      }
    });

    assert.equal(response.status, 204);
    assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:8083');
  });

  it('continues to reject non-local origins not in the CORS allowlist', async () => {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://untrusted.example',
        'Access-Control-Request-Method': 'POST'
      }
    });

    assert.equal(response.status, 403);
    assert.equal(response.headers.get('access-control-allow-origin'), null);
  });

  it('creates accounts for each supported role', async () => {
    for (const role of ['teacher', 'student']) {
      const roleCredentials = {
        teacher: { staffNo: `STAFF-${Date.now()}` },
        student: {
          admissionNo: `ADM-${Date.now()}`,
          dateOfBirth: '2010-05-14'
        }
      }[role];
      const response = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: `${role} test`,
          email: `${role}-${Date.now()}-${Math.random()}@example.com`,
          password: 'StrongTestPass1!',
          role,
          ...roleCredentials
        })
      });
      const body = await response.json();

      assert.equal(response.status, 200, `${role}: ${JSON.stringify(body)}`);
      assert.equal(body.data.user.role, role);
    }
  });

  it('allows the first administrator without an invitation and rejects another', async () => {
    const registerAdmin = (email) => fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Bootstrap Administrator',
        email,
        password: 'StrongTestPass1!',
        role: 'admin'
      })
    });
    const firstResponse = await registerAdmin('bootstrap-admin@example.com');
    const firstBody = await firstResponse.json();
    const secondResponse = await registerAdmin('second-admin@example.com');
    const secondBody = await secondResponse.json();

    assert.equal(firstResponse.status, 200);
    assert.equal(firstBody.data.user.role, 'admin');
    assert.equal(secondResponse.status, 409);
    assert.equal(secondBody.error.code, 'ADMIN_ALREADY_REGISTERED');
  });

  it('rejects unsupported account roles', async () => {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Unknown Role',
        email: 'unknown-role@example.com',
        password: 'test-password',
        role: 'librarian'
      })
    });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
  });

  it('rejects parent account registration', async () => {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Parent Account',
        email: 'parent-registration@example.com',
        password: 'StrongTestPass1!',
        role: 'parent',
        studentAdmissionNo: 'ADM-EXISTING-1'
      })
    });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
  });

  it('blocks existing parent account login and parent-role tokens', async () => {
    const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'parent@school.edu', password: 'parent123' })
    });
    const loginBody = await loginResponse.json();
    assert.equal(loginResponse.status, 403);
    assert.equal(loginBody.error.code, 'UNSUPPORTED_ACCOUNT_ROLE');

    const legacyParentToken = jwt.sign(
      { sub: 'parent-1', role: 'parent' },
      process.env.JWT_SECRET
    );
    const protectedResponse = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${legacyParentToken}` }
    });
    const protectedBody = await protectedResponse.json();
    assert.equal(protectedResponse.status, 403);
    assert.equal(protectedBody.error.code, 'FORBIDDEN');
  });

  it('serves fee records through the student portal', async () => {
    const response = await fetch(`${baseUrl}/api/fees/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.deepEqual(body.data.items, []);
  });

  it('lets administrators assign a student photo URL and exposes it only to that student', async () => {
    const adminToken = jwt.sign(
      { sub: 'admin-1', role: 'admin' },
      process.env.JWT_SECRET
    );
    const photoUrl = 'https://school.example.edu/photos/student-1.jpg';
    const updateResponse = await fetch(`${baseUrl}/api/admin/students/student-1/profile-photo`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ photoUrl })
    });
    const updateBody = await updateResponse.json();
    const profileResponse = await fetch(`${baseUrl}/api/profile/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const profileBody = await profileResponse.json();
    const studentWriteResponse = await fetch(`${baseUrl}/api/admin/students/student-1/profile-photo`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ photoUrl })
    });

    assert.equal(updateResponse.status, 200);
    assert.equal(updateBody.data.photoUrl, photoUrl);
    assert.equal(profileResponse.status, 200);
    assert.equal(profileBody.data.profile.photoUrl, photoUrl);
    assert.equal(studentWriteResponse.status, 403);
  });

  it('requires account-type-specific credentials', async () => {
    for (const role of ['student', 'teacher']) {
      const response = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: `${role} missing credentials`,
          email: `${role}-missing-${Math.random()}@example.com`,
          password: 'StrongTestPass1!',
          role
        })
      });
      const body = await response.json();

      assert.equal(response.status, 400);
      assert.equal(body.error.code, 'VALIDATION_ERROR');
    }
  });

  it('rejects duplicate student admission and teacher staff numbers', async () => {
    for (const [role, credential] of [
      ['student', { admissionNo: 'ADM-DUPLICATE-1', dateOfBirth: '2010-05-14' }],
      ['teacher', { staffNo: 'STAFF-DUPLICATE-1' }]
    ]) {
      const createAccount = (suffix) => fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: `${role} duplicate check`,
          email: `${role}-duplicate-${suffix}@example.com`,
          password: 'StrongTestPass1!',
          role,
          ...credential
        })
      });
      const firstResponse = await createAccount('first');
      const duplicateResponse = await createAccount('second');
      const duplicateBody = await duplicateResponse.json();

      assert.equal(firstResponse.status, 200);
      assert.equal(duplicateResponse.status, 409);
      assert.equal(duplicateBody.error.code, 'USER_EXISTS');
    }
  });

  it('rejects invalid student dates of birth', async () => {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Invalid Birth Date',
        email: 'invalid-birth-date@example.com',
        password: 'StrongTestPass1!',
        role: 'student',
        admissionNo: 'ADM-INVALID-DATE',
        dateOfBirth: '2035-02-30'
      })
    });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
  });

  it('rejects passwords that do not meet the strength requirements', async () => {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Weak Password',
        email: 'weak-password@example.com',
        password: 'short',
        role: 'student'
      })
    });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
  });

  it('normalizes email addresses and rejects duplicate accounts regardless of case', async () => {
    const email = `unique-${Date.now()}@example.com`;
    const registration = {
      fullName: 'Unique Account',
      email,
      password: 'StrongTestPass1!',
      role: 'student',
      admissionNo: `ADM-EMAIL-${Date.now()}`,
      dateOfBirth: '2010-05-14'
    };
    const firstResponse = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registration)
    });
    const firstBody = await firstResponse.json();
    const duplicateResponse = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...registration, email: email.toUpperCase() })
    });
    const duplicateBody = await duplicateResponse.json();

    assert.equal(firstResponse.status, 200);
    assert.equal(firstBody.data.user.email, email);
    assert.equal(duplicateResponse.status, 409);
    assert.equal(duplicateBody.error.code, 'USER_EXISTS');
  });

  it('validates a compliant lower-secondary subject selection', async () => {
    const selection = {
      curriculum: 'lower-secondary',
      level: 'S.1',
      subjects: [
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
        'Physical Education',
        'Agriculture'
      ]
    };

    const response = await fetch(`${baseUrl}/api/enrolment/validate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(selection)
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.valid, true);
  });

  it('rejects invalid subject combinations before payment', async () => {
    const response = await fetch(`${baseUrl}/api/enrolment/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        studentId: 'student-1',
        curriculum: 'lower-secondary',
        level: 'S.1',
        subjects: [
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
        ]
      })
    });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'INVALID_ENROLMENT');
  });

  it('returns only the signed-in student enrollment history', async () => {
    const studentId = String(jwt.decode(token).sub);
    const selection = {
      studentId,
      curriculum: 'lower-secondary',
      level: 'S.1',
      subjects: [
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
        'Physical Education',
        'Agriculture'
      ]
    };
    const registrationResponse = await fetch(`${baseUrl}/api/enrolment/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(selection)
    });
    const registrationBody = await registrationResponse.json();
    const historyResponse = await fetch(`${baseUrl}/api/enrolment/my?studentId=another-student`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const historyBody = await historyResponse.json();

    assert.equal(registrationResponse.status, 200);
    assert.equal(historyResponse.status, 200);
    assert.ok(historyBody.data.items.some((item) => item.id === registrationBody.data.enrolment.id));
    assert.ok(historyBody.data.items.every((item) => item.studentId === studentId));
    assert.equal(registrationBody.data.enrolment.academicYear, '2026/2027');
    assert.deepEqual(historyBody.data.items.find((item) => item.id === registrationBody.data.enrolment.id).subjects, selection.subjects);
  });

  it('supports partial and full enrollment payments without seeding fee records', async () => {
    const paymentToken = jwt.sign(
      { sub: 'student-payment-test', role: 'student' },
      process.env.JWT_SECRET
    );
    const studentId = String(jwt.decode(paymentToken).sub);
    const registrationResponse = await fetch(`${baseUrl}/api/enrolment/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${paymentToken}`
      },
      body: JSON.stringify({
        studentId,
        curriculum: 'lower-secondary',
        level: 'S.1',
        subjects: [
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
          'Physical Education',
          'Agriculture'
        ]
      })
    });
    const registration = (await registrationResponse.json()).data.enrolment;
    const unpaidExamRegistrationResponse = await fetch(`${baseUrl}/api/enrolment/${registration.id}/exam-registration`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${paymentToken}` }
    });
    const unpaidExamRegistration = await unpaidExamRegistrationResponse.json();
    const partialResponse = await fetch(`${baseUrl}/api/enrolment/payments/${registration.id}/confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${paymentToken}`
      },
      body: JSON.stringify({ amount: 50000, method: 'mobile-money' })
    });
    const partialPayment = await partialResponse.json();
    const remaining = registration.fee - 50000;
    const fullResponse = await fetch(`${baseUrl}/api/enrolment/payments/${registration.id}/confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${paymentToken}`
      },
      body: JSON.stringify({ amount: remaining, method: 'mobile-money' })
    });
    const fullPayment = await fullResponse.json();
    const otherStudentToken = jwt.sign(
      { sub: 'another-student-payment-test', role: 'student' },
      process.env.JWT_SECRET
    );
    const otherStudentExamRegistrationResponse = await fetch(`${baseUrl}/api/enrolment/${registration.id}/exam-registration`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${otherStudentToken}` }
    });
    const otherStudentExamRegistration = await otherStudentExamRegistrationResponse.json();
    const examRegistrationResponse = await fetch(`${baseUrl}/api/enrolment/${registration.id}/exam-registration`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${paymentToken}` }
    });
    const examRegistration = await examRegistrationResponse.json();
    const duplicateExamRegistrationResponse = await fetch(`${baseUrl}/api/enrolment/${registration.id}/exam-registration`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${paymentToken}` }
    });
    const duplicateExamRegistration = await duplicateExamRegistrationResponse.json();
    const feesResponse = await fetch(`${baseUrl}/api/fees/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const fees = await feesResponse.json();

    assert.equal(partialResponse.status, 200);
    assert.equal(partialPayment.data.enrolment.status, 'pending_payment');
    assert.equal(partialPayment.data.enrolment.amountPaid, 50000);
    assert.match(partialPayment.data.message, /Remaining balance/);
    assert.equal(unpaidExamRegistrationResponse.status, 409);
    assert.equal(unpaidExamRegistration.error.code, 'PAYMENT_REQUIRED');
    assert.equal(fullResponse.status, 200);
    assert.equal(fullPayment.data.enrolment.status, 'enrolled');
    assert.equal(fullPayment.data.enrolment.amountPaid, registration.fee);
    assert.equal(otherStudentExamRegistrationResponse.status, 403);
    assert.equal(otherStudentExamRegistration.error.code, 'FORBIDDEN');
    assert.equal(examRegistrationResponse.status, 200);
    assert.ok(examRegistration.data.enrolment.examRegisteredAt);
    assert.equal(duplicateExamRegistrationResponse.status, 200);
    assert.equal(duplicateExamRegistration.data.enrolment.examRegisteredAt, examRegistration.data.enrolment.examRegisteredAt);
    assert.equal(feesResponse.status, 200);
    assert.deepEqual(fees.data.items, []);
    assert.equal(registration.academicYear, '2026/2027');
  });

  it('exposes the configured academic year and prevents duplicate yearly enrollment', async () => {
    const yearToken = jwt.sign(
      { sub: 'student-year-test', role: 'student' },
      process.env.JWT_SECRET
    );
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${yearToken}`
    };
    const response = await fetch(`${baseUrl}/api/enrolment/academic-year`, {
      headers: { Authorization: headers.Authorization }
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.data.academicYear, '2026/2027');

    const selection = {
      studentId: String(jwt.decode(yearToken).sub),
      curriculum: 'lower-secondary',
      level: 'S.1',
      subjects: [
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
        'Physical Education',
        'Agriculture'
      ]
    };
    const firstResponse = await fetch(`${baseUrl}/api/enrolment/register`, {
      method: 'POST',
      headers,
      body: JSON.stringify(selection)
    });
    const duplicateResponse = await fetch(`${baseUrl}/api/enrolment/register`, {
      method: 'POST',
      headers,
      body: JSON.stringify(selection)
    });
    const duplicateBody = await duplicateResponse.json();
    assert.equal(firstResponse.status, 200);
    assert.equal(duplicateResponse.status, 409);
    assert.equal(duplicateBody.error.code, 'ALREADY_ENROLLED');
  });
});
