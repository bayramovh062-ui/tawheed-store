jest.mock('../src/config/prisma', () => require('./helpers/fakePrisma'))
jest.mock('../src/utils/sendEmail', () => ({ sendOtpEmail: jest.fn().mockResolvedValue() }))
jest.mock('../src/utils/createLimiter', () => () => (req, res, next) => next())

const request = require('supertest')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const fakePrisma = require('./helpers/fakePrisma')
const { sendOtpEmail } = require('../src/utils/sendEmail')
const { newUser, registerUser } = require('./helpers/authFlow')

beforeEach(() => {
    fakePrisma.reset()
    sendOtpEmail.mockClear()
})

describe('POST /api/auth/login', () => {
    test('logs in a verified user and returns token and data', async () => {
        await registerUser()
        fakePrisma.getUsers()[0].isVerified = true

        const res = await request(app)
            .post('/api/auth/login')
            .send({ email: newUser.email, password: newUser.password })

        expect(res.status).toBe(200)
        const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET)
        expect(decoded.email).toBe(newUser.email)
        expect(res.body.data.email).toBe(newUser.email)
        expect(res.body.data.password).toBeUndefined()
    })

    test('rejects a wrong password', async () => {
        await registerUser()
        fakePrisma.getUsers()[0].isVerified = true

        const res = await request(app)
            .post('/api/auth/login')
            .send({ email: newUser.email, password: 'wrongpassword' })

        expect(res.status).toBe(400)
        expect(res.body.message).toBe('Invalid email or password')
    })

    test('rejects an unknown email with the same message', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .send({ email: 'nobody@example.com', password: 'password123' })

        expect(res.status).toBe(400)
        expect(res.body.message).toBe('Invalid email or password')
    })

    test('rejects an unverified user', async () => {
        await registerUser()

        const res = await request(app)
            .post('/api/auth/login')
            .send({ email: newUser.email, password: newUser.password })

        expect(res.status).toBe(403)
    })
})