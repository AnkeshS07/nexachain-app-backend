const request = require('supertest');
const { createApp } = require('../src/app');

const app = createApp();

describe('Auth API', () => {
  test('register → login → me', async () => {
    const email = `auth${Date.now()}@test.com`;
    const registerRes = await request(app).post('/api/auth/register').send({
      fullName: 'Auth User',
      email,
      mobileNumber: '9876543210',
      password: 'Password123!',
    });

    expect(registerRes.status).toBe(201);
    expect(registerRes.body.success).toBe(true);
    expect(registerRes.body.data.token).toBeTruthy();

    const loginRes = await request(app).post('/api/auth/login').send({
      email,
      password: 'Password123!',
    });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.data.token;

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.email).toBe(email);
    expect(meRes.body.data.passwordHash).toBeUndefined();
  });

  test('rejects missing token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});
