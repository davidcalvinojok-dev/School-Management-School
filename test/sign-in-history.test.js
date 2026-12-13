process.env.NODE_ENV = 'development';
process.env.DB_HOST = '127.0.0.1';
process.env.DB_PORT = '3306';
process.env.DB_USER = 'test';
process.env.DB_PASS = '';
process.env.DB_NAME = 'school_management_test';
process.env.JWT_SECRET = 'test-secret-that-is-long-enough-to-pass-validation';

const { scryptSync } = require('node:crypto');
const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../src/config/db');

const password = 'correct-password';
const passwordHash = `scrypt:test-salt:${scryptSync(password, 'test-salt', 64).toString('hex')}`;
const user = {
  id: 42,
  role: 'student',
  email: 'student@example.com',
  fullName: 'Test Student',
  password_hash: passwordHash
};
const executeCalls = [];
const originalExecute = pool.execute;
let server;
let baseUrl;

describe('sign-in history', () => {
  before(async () => {
    pool.execute = async (sql, values) => {
      executeCalls.push({ sql, values });
      if (sql.startsWith('SELECT u.id')) {
        return [[user], []];
      }
      if (sql.startsWith('INSERT INTO user_sign_in_history')) {
        return [{ affectedRows: 1 }, []];
      }
      throw new Error(`Unexpected database query in test: ${sql}`);
    };

    const app = require('../src/app');
    server = app.listen(0);
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    pool.execute = originalExecute;
  });

  it('records successful sign-ins with only the user ID', async () => {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: `  ${user.email.toUpperCase()}  `, password })
    });

    assert.equal(response.status, 200);
    assert.equal(executeCalls.length, 2);
    assert.deepEqual(executeCalls[0].values, [user.email]);
    assert.match(executeCalls[1].sql, /INSERT INTO user_sign_in_history \(user_id\) VALUES \(\?\)/);
    assert.deepEqual(executeCalls[1].values, ['42']);
  });

  it('does not record failed sign-ins', async () => {
    executeCalls.length = 0;
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: user.email, password: 'wrong-password' })
    });

    assert.equal(response.status, 401);
    assert.equal(executeCalls.length, 1);
    assert.equal(executeCalls[0].sql.startsWith('SELECT u.id'), true);
  });
});
