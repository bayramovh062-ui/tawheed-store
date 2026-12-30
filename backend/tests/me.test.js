jest.mock('../src/config/prisma', () => require('./helpers/fakePrisma'))
jest.mock('../src/utils/sendEmail', () => ({ sendOtpEmail: jest.fn().mockResolvedValue() }))
jest.mock('../src/utils/createLimiter', () => () => (req, res, next) => next())

const request = require('supertest')
const app = require('../src/app')
const fakePrisma = require('./helpers/fakePrisma')
const { sendOtpEmail } = require('../src/utils/sendEmail')
const { newUser, registerUser } = require('./helpers/authFlow')

beforeEach(() => {
    fakePrisma.reset()
    sendOtpEmail.mockClear()
})

const loginAndGetResponse = async () => {
    await registerUser()
    fakePrisma.getUsers()[0].isVerified = true
    return request(app)
        .post('/api/auth/login')
        .send({ email: newUser.email, password: newUser.password })
}

const getMe = (token) => request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`)

describe('GET /api/auth/me', () => {
    test('returns the user in the same shape as login for a valid token', async () => {
        const login = await loginAndGetResponse()

        const res = await getMe(login.body.token)

        expect(res.status).toBe(200)
        expect(res.body.message).toEqual(expect.any(String))
        expect(res.body.data).toEqual(login.body.data)
        expect(res.body.data.password).toBeUndefined()
    })

    test('rejects a request without a token', async () => {
        const res = await request(app).get('/api/auth/me')

        expect(res.status).toBe(401)
    })

    test('rejects an invalid token', async () => {
        const res = await getMe('not-a-real-token')

        expect(res.status).toBe(401)
    })

    test('returns 401 for a deleted user', async () => {
        const login = await loginAndGetResponse()
        fakePrisma.getUsers().splice(0, 1)

        const res = await getMe(login.body.token)

        expect(res.status).toBe(401)
    })
})
