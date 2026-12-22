jest.mock('../src/config/prisma', () => require('./helpers/fakePrisma'))
jest.mock('../src/utils/sendEmail', () => ({ sendOtpEmail: jest.fn().mockResolvedValue() }))
jest.mock('../src/utils/createLimiter', () => () => (req, res, next) => next())

const request = require('supertest')
const app = require('../src/app')
const fakePrisma = require('./helpers/fakePrisma')
const { sendOtpEmail } = require('../src/utils/sendEmail')
const bcrypt = require('bcryptjs')

const newUser = {
    name: 'Test',
    last_name: 'User',
    email: 'test@example.com',
    password: 'password123',
}

beforeEach(() => {
    fakePrisma.reset()
    sendOtpEmail.mockClear()
})

describe('POST /api/auth/register', () => {
    test('creates an unverified user, hashes password and OTP, sends the OTP by email', async () => {
        const res = await request(app).post('/api/auth/register').send(newUser)

        expect(res.status).toBe(201)
        expect(sendOtpEmail).toHaveBeenCalledTimes(1)

        const [toEmail, otp] = sendOtpEmail.mock.calls[0]
        expect(toEmail).toBe(newUser.email)
        expect(otp).toMatch(/^\d{6}$/)

        const stored = fakePrisma.getUsers()[0]
        expect(stored.isVerified).toBe(false)
        expect(stored.password).not.toBe(newUser.password)
        expect(stored.otpCode).not.toBe(otp)
    })

    test('rejects an already verified email', async () => {
        await request(app).post('/api/auth/register').send(newUser)
        fakePrisma.getUsers()[0].isVerified = true

        const res = await request(app).post('/api/auth/register').send(newUser)

        expect(res.status).toBe(400)
    })
    test('does not overwrite an unverified account on re-registration', async () => {
        const first = await request(app).post('/api/auth/register').send(newUser)

        const second = await request(app)
            .post('/api/auth/register')
            .send({ ...newUser, name: 'Hacker', last_name: 'Evil', password: 'hackerpass123' })

        expect(second.status).toBe(first.status)
        expect(second.body).toEqual(first.body)
        expect(fakePrisma.getUsers()).toHaveLength(1)
        expect(sendOtpEmail).toHaveBeenCalledTimes(2)

        const stored = fakePrisma.getUsers()[0]
        expect(stored.name).toBe('Test')
        expect(await bcrypt.compare(newUser.password, stored.password)).toBe(true)
    })
})

describe('TAW-9 validation', () => {
    const register = (data) =>
        request(app).post('/api/auth/register').send({ ...newUser, ...data })

    test('rejects an invalid email', async () => {
        const res = await register({ email: 'abc' })
        expect(res.status).toBe(400)
        expect(res.body.message).toBe('validation error')
    })

    test('normalizes an uppercase email and allows lowercase login', async () => {
        await register({ email: '  TEST@Example.com ' })
        expect(fakePrisma.getUsers()[0].email).toBe('test@example.com')
        fakePrisma.getUsers()[0].isVerified = true

        const res = await request(app)
            .post('/api/auth/login')
            .send({ email: 'test@example.com', password: newUser.password })
        expect(res.status).toBe(200)
    })

    test('rejects a password longer than 72 bytes', async () => {
        const res = await register({ password: 'a'.repeat(73) })
        expect(res.status).toBe(400)
    })
})