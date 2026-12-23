const request = require('supertest')
const app = require('../src/app')


process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test'
process.env.JWT_SECRET = 'test-secret'
process.env.EMAIL_USER = 'test@example.com'
process.env.EMAIL_PASS = 'test-pass'
process.env.ADMIN_PHONE = '994501234567'

test('GET / responds with 200', async () => {
    const res = await request(app).get('/')
    expect(res.status).toBe(200)
})