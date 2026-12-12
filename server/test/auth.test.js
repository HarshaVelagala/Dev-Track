const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { after, before, test } = require('node:test');
const { createApp } = require('../app');

process.env.JWT_SECRET = 'test-secret-that-is-only-used-by-the-test-suite';

let server;
let baseUrl;
let users;

class FakeUser {
  constructor(user) {
    Object.assign(this, user);
    this._id = new mongoose.Types.ObjectId();
  }

  static async create(userData) {
    if (users.some((user) => user.email === userData.email)) {
      const error = new Error('Duplicate email');
      error.code = 11000;
      throw error;
    }

    const user = new FakeUser(userData);
    users.push(user);
    return user;
  }

  static findOne({ email }) {
    return {
      select: async () => users.find((user) => user.email === email) || null,
    };
  }

  static async findById(id) {
    return users.find((user) => String(user._id) === id) || null;
  }
}

const request = async (path, { method = 'GET', body, token } = {}) => {
  const headers = {};
  if (body) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { response, data: await response.json() };
};

before(async () => {
  users = [];
  server = createApp({ userModel: FakeUser }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/auth`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test('User model requires name, email, and password', async () => {
  const User = require('../models/User');
  const user = new User({});
  await assert.rejects(user.validate(), (error) => {
    assert.ok(error.errors.name);
    assert.ok(error.errors.email);
    assert.ok(error.errors.password);
    return true;
  });
});

test('registration rejects missing required inputs with HTTP 400', async () => {
  const { response, data } = await request('/register', {
    method: 'POST',
    body: { name: 'Ada', email: 'ada@example.com' },
  });
  assert.equal(response.status, 400);
  assert.deepEqual(data, {
    success: false,
    message: 'Name, email, and password are required',
  });
});

test('registration rejects passwords shorter than eight characters', async () => {
  const { response, data } = await request('/register', {
    method: 'POST',
    body: { name: 'Ada', email: 'short@example.com', password: '1234567' },
  });
  assert.equal(response.status, 400);
  assert.deepEqual(data, {
    success: false,
    message: 'Password must be at least 8 characters long',
  });
  assert.equal(users.some((user) => user.email === 'short@example.com'), false);
});

test('registration accepts an eight-character password', async () => {
  const { response, data } = await request('/register', {
    method: 'POST',
    body: { name: 'Ada', email: 'minimum@example.com', password: '12345678' },
  });
  assert.equal(response.status, 201);
  assert.equal(data.success, true);
  const registeredUser = users.find((user) => user.email === 'minimum@example.com');
  assert.equal(await bcrypt.compare('12345678', registeredUser.password), true);
});

test('registration normalizes email, hashes password, and omits the hash', async () => {
  const { response, data } = await request('/register', {
    method: 'POST',
    body: { name: ' Ada Lovelace ', email: ' ADA@Example.com ', password: 'correct horse' },
  });
  assert.equal(response.status, 201);
  assert.equal(data.success, true);
  assert.equal(data.user.name, 'Ada Lovelace');
  assert.equal(data.user.email, 'ada@example.com');
  assert.equal(data.user.password, undefined);
  const registeredUser = users.find((user) => user.email === 'ada@example.com');
  assert.equal(await bcrypt.compare('correct horse', registeredUser.password), true);
  assert.equal(JSON.stringify(data).includes(registeredUser.password), false);
  assert.ok(data.token);
});

test('registration rejects duplicate normalized emails with HTTP 409', async () => {
  const { response, data } = await request('/register', {
    method: 'POST',
    body: { name: 'Another Ada', email: 'ada@example.com', password: 'another password' },
  });
  assert.equal(response.status, 409);
  assert.equal(data.success, false);
});

test('login succeeds with normalized email and never returns the password hash', async () => {
  const { response, data } = await request('/login', {
    method: 'POST',
    body: { email: ' ADA@example.com ', password: 'correct horse' },
  });
  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(data.user.email, 'ada@example.com');
  assert.equal(data.user.password, undefined);
  assert.equal(JSON.stringify(data).includes(users[0].password), false);
  assert.ok(data.token);
});

test('login rejects an incorrect password with HTTP 401', async () => {
  const { response, data } = await request('/login', {
    method: 'POST',
    body: { email: 'ada@example.com', password: 'incorrect' },
  });
  assert.equal(response.status, 401);
  assert.deepEqual(data, { success: false, message: 'Invalid email or password' });
});

test('protected route rejects a missing token with HTTP 401', async () => {
  const { response, data } = await request('/me');
  assert.equal(response.status, 401);
  assert.equal(data.success, false);
});

test('protected route rejects an invalid token with HTTP 401', async () => {
  const { response, data } = await request('/me', { token: 'not-a-valid-token' });
  assert.equal(response.status, 401);
  assert.equal(data.success, false);
});

test('protected route rejects an expired token with HTTP 401', async () => {
  const token = jwt.sign({ sub: String(users[0]._id) }, process.env.JWT_SECRET, { expiresIn: -1 });
  const { response, data } = await request('/me', { token });
  assert.equal(response.status, 401);
  assert.equal(data.success, false);
});

test('protected route returns the current user for a valid token', async () => {
  const login = await request('/login', {
    method: 'POST',
    body: { email: 'ada@example.com', password: 'correct horse' },
  });
  const { response, data } = await request('/me', { token: login.data.token });
  assert.equal(response.status, 200);
  assert.deepEqual(data, {
    success: true,
    user: {
      id: String(users.find((user) => user.email === 'ada@example.com')._id),
      name: 'Ada Lovelace',
      email: 'ada@example.com',
    },
  });
  assert.equal(data.user.password, undefined);
});
