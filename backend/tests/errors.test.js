jest.mock('../src/config/prisma', () => ({
    product: { findMany: jest.fn(), count: jest.fn() },
    order: { findUnique: jest.fn(), update: jest.fn() },
}))

const request = require('supertest')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const prisma = require('../src/config/prisma')

const tokenFor = (role) =>
    jwt.sign({ id: 1, email: 'user@example.com', role }, process.env.JWT_SECRET)

let logSpy
let errorSpy

beforeEach(() => {
    prisma.product.findMany.mockReset()
    prisma.product.count.mockReset().mockResolvedValue(0)
    prisma.order.findUnique.mockReset()
    prisma.order.update.mockReset()

    logSpy = jest.spyOn(console, 'log').mockImplementation(() => {})
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
    logSpy.mockRestore()
    errorSpy.mockRestore()
})

describe('TAW-15 unknown routes', () => {
    test('returns a JSON 404 instead of the default HTML page', async () => {
        const res = await request(app).get('/api/does-not-exist')

        expect(res.status).toBe(404)
        expect(res.headers['content-type']).toMatch(/json/)
        expect(res.body.status).toBe('fail')
        expect(res.body.message).toBe('Route not found: GET /api/does-not-exist')
    })

    test('works for other methods and for paths outside /api', async () => {
        const res = await request(app).post('/nothing-here')

        expect(res.status).toBe(404)
        expect(res.body.status).toBe('fail')
        expect(res.body.message).toBe('Route not found: POST /nothing-here')
    })
})

describe('TAW-15 consistent error format', () => {
    test('admin route with a non-admin token returns 403 in the { status, message } format', async () => {
        const res = await request(app)
            .post('/api/categories')
            .set('Authorization', `Bearer ${tokenFor('USER')}`)
            .send({ name: 'Phones' })

        expect(res.status).toBe(403)
        expect(res.body.status).toBe('fail')
        expect(res.body.message).toBe('You are not authorized to access this route')
    })

    test('missing token returns 401 in the same format', async () => {
        const res = await request(app).get('/api/order/my-orders')

        expect(res.status).toBe(401)
        expect(res.body.status).toBe('fail')
        expect(res.body.message).toBe('Access token is missing')
    })

    test('updating the status of an unknown order returns 404 in the same format', async () => {
        prisma.order.findUnique.mockResolvedValue(null)

        const res = await request(app)
            .put('/api/order/999')
            .set('Authorization', `Bearer ${tokenFor('ADMIN')}`)
            .send({ status: 'PAID' })

        expect(res.status).toBe(404)
        expect(res.body.status).toBe('fail')
        expect(res.body.message).toEqual(expect.any(String))
    })

    test('an invalid status transition returns 400 in the same format', async () => {
        prisma.order.findUnique.mockResolvedValue({ id: 1, status: 'DELIVERED' })

        const res = await request(app)
            .put('/api/order/1')
            .set('Authorization', `Bearer ${tokenFor('ADMIN')}`)
            .send({ status: 'PAID' })

        expect(res.status).toBe(400)
        expect(res.body.status).toBe('fail')
        expect(res.body.message).toBe("You can't update status of DELIVERED order")
        expect(prisma.order.update).not.toHaveBeenCalled()
    })
})

describe('TAW-15 server errors', () => {
    test('hides the internal error message from the client and logs it on the server', async () => {
        prisma.product.findMany.mockRejectedValue(new Error('secret db detail'))

        const res = await request(app).get('/api/products')

        expect(res.status).toBe(500)
        expect(res.body.status).toBe('error')
        expect(res.body.message).toBe('Internal Server Error')
        expect(JSON.stringify(res.body)).not.toContain('secret db detail')
        expect(errorSpy).toHaveBeenCalled()
    })
})

describe('TAW-15 logging', () => {
    test('does not log expected 4xx errors', async () => {
        await request(app).get('/api/does-not-exist')
        await request(app).get('/api/order/my-orders')

        expect(logSpy).not.toHaveBeenCalled()
        expect(errorSpy).not.toHaveBeenCalled()
    })
})
