const request = require('supertest')
const app = require('../../src/app')
const { sendOtpEmail } = require('../../src/utils/sendEmail')

const newUser = {
    name: 'Test',
    last_name: 'User',
    email: 'test@example.com',
    password: 'password123',
}

const registerUser = async (overrides = {}) => {
    await request(app).post('/api/auth/register').send({ ...newUser, ...overrides })
    const [, otp] = sendOtpEmail.mock.calls.at(-1)
    return otp
}

module.exports = { newUser, registerUser }