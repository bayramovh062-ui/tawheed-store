jest.mock('../src/config/prisma', () => require('./helpers/fakePrisma'))
jest.mock('../src/utils/sendEmail', () => ({ sendOtpEmail: jest.fn().mockResolvedValue() }))
jest.mock('../src/utils/createLimiter', () => () => (req, res, next) => next())

const request = require('supertest')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const fakePrisma = require('./helpers/fakePrisma')
const { sendOtpEmail } = require('../src/utils/sendEmail')
const { newUser, registerUser } = require('./helpers/authFlow')

const verify = (otpCode, email = newUser.email) =>
    request(app).post('/api/auth/verify-otp').send({ email, otpCode })

const wrongCodeFor = (otp) => (otp === '000000' ? '111111' : '000000')

beforeEach(() => {
    fakePrisma.reset()
    sendOtpEmail.mockClear()
})

describe('POST /api/auth/verify-otp', () => {
    test('verifies the user with the correct OTP and returns a token', async () => {
        const otp = await registerUser()

        const res = await verify(otp)

        expect(res.status).toBe(200)
        expect(jwt.verify(res.body.token, process.env.JWT_SECRET).email).toBe(newUser.email)
        const stored = fakePrisma.getUsers()[0]
        expect(stored.isVerified).toBe(true)
        expect(stored.otpCode).toBeNull()
    })

    test('rejects a wrong OTP', async () => {
        const otp = await registerUser()

        const res = await verify(wrongCodeFor(otp))

        expect(res.status).toBe(400)
        expect(res.body.message).toBe('Invalid OTP code')
    })

    test('rejects an expired OTP', async () => {
        const otp = await registerUser()
        fakePrisma.getUsers()[0].otpExpiresAt = new Date(Date.now() - 1000)

        const res = await verify(otp)

        expect(res.status).toBe(400)
        expect(res.body.message).toBe('OTP code has expired')
    })

    test('invalidates the OTP after too many wrong attempts, even for the correct code', async () => {
        const otp = await registerUser()
        const wrong = wrongCodeFor(otp)

        for (let i = 0; i < 5; i++) {
            const res = await verify(wrong)
            expect(res.body.message).toBe('Invalid OTP code')
        }

        const blocked = await verify(wrong)
        expect(blocked.status).toBe(400)
        expect(blocked.body.message).toMatch(/Maximum OTP attempts exceeded/)

        const correctButLate = await verify(otp)
        expect(correctButLate.status).toBe(400)
        expect(fakePrisma.getUsers()[0].isVerified).toBe(false)
    })

    test('returns 404 for an unknown user', async () => {
        const res = await verify('123456', 'nobody@example.com')
        expect(res.status).toBe(404)
    })

    test('rejects an already verified user', async () => {
        const otp = await registerUser()
        await verify(otp)

        const res = await verify(otp)

        expect(res.status).toBe(400)
        expect(res.body.message).toBe('User is already verified')
    })
})

describe('POST /api/auth/resend-otp', () => {
    const resend = (email = newUser.email) =>
        request(app).post('/api/auth/resend-otp').send({ email })

    test('sends a new OTP and lets the user verify after being locked out', async () => {
        const firstOtp = await registerUser()
        const wrong = wrongCodeFor(firstOtp)
        for (let i = 0; i < 6; i++) {
            await verify(wrong)
        }

        const res = await resend()
        expect(res.status).toBe(200)
        expect(sendOtpEmail).toHaveBeenCalledTimes(2)
        expect(fakePrisma.getUsers()[0].otpAttemptsCount).toBe(0)

        const [, newOtp] = sendOtpEmail.mock.calls.at(-1)
        const verified = await verify(newOtp)
        expect(verified.status).toBe(200)
    })

    test('returns 404 for an unknown user', async () => {
        const res = await resend('nobody@example.com')
        expect(res.status).toBe(404)
    })

    test('rejects an already verified user', async () => {
        const otp = await registerUser()
        await verify(otp)

        const res = await resend()

        expect(res.status).toBe(400)
    })
})