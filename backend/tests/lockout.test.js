jest.mock('../src/config/prisma', () => require('./helpers/fakePrisma'))
jest.mock('../src/utils/sendEmail', () => ({ sendOtpEmail: jest.fn().mockResolvedValue() }))
jest.mock('../src/utils/createLimiter', () => () => (req, res, next) => next())

const request = require('supertest')
const app = require('../src/app')
const fakePrisma = require('./helpers/fakePrisma')
const { sendOtpEmail } = require('../src/utils/sendEmail')
const { newUser, registerUser } = require('./helpers/authFlow')

const login = (password = newUser.password, email = newUser.email) =>
    request(app).post('/api/auth/login').send({ email, password })

const failLogin = async (times) => {
    for (let i = 0; i < times; i++) await login('wrongpassword')
}

const getUser = () => fakePrisma.getUsers()[0]

const createVerifiedUser = async () => {
    await registerUser()
    getUser().isVerified = true
}

beforeEach(() => {
    fakePrisma.reset()
    sendOtpEmail.mockClear()
})

describe('TAW-10 account lockout', () => {
    test('locks the account after 5 failed attempts, even for the correct password', async () => {
        await createVerifiedUser()
        await failLogin(5)

        const res = await login()

        expect(res.status).toBe(403)
        expect(res.body.message).toMatch(/temporarily locked/)
        expect(res.body.token).toBeUndefined()
    })

    test('does not lock after only 4 failed attempts', async () => {
        await createVerifiedUser()
        await failLogin(4)

        const res = await login()

        expect(res.status).toBe(200)
    })

    test('resets the counter after a successful login', async () => {
        await createVerifiedUser()
        await failLogin(4)
        await login()

        expect(getUser().loginAttemptCount).toBe(0)

        await failLogin(4)
        expect((await login()).status).toBe(200)
    })

    test('unlocks after the lock expires and starts counting again', async () => {
        await createVerifiedUser()
        await failLogin(5)
        getUser().lockUntil = new Date(Date.now() - 1000)

        await failLogin(1)

        expect(getUser().loginAttemptCount).toBe(1)
        expect((await login()).status).toBe(200)
    })
})

describe('TAW-10 identical responses', () => {
    const expectInvalid = (res) => {
        expect(res.status).toBe(400)
        expect(res.body.message).toBe('Invalid email or password')
    }

    test('wrong password', async () => {
        await createVerifiedUser()
        expectInvalid(await login('wrongpassword'))
    })

    test('unknown email', async () => {
        expectInvalid(await login('wrongpassword', 'nobody@example.com'))
    })

    test('unverified account with a wrong password', async () => {
        await registerUser()
        expectInvalid(await login('wrongpassword'))
    })
})
