jest.mock('../src/config/prisma', () => ({}))

const request = require('supertest')
const app = require('../src/app')

const allowedOrigin = process.env.CLIENT_URL
const evilOrigin = 'https://evil.example.com'

describe('TAW-16 security headers (helmet)', () => {
    test('does not reveal that the server runs Express', async () => {
        const res = await request(app).get('/')

        expect(res.status).toBe(200)
        expect(res.headers['x-powered-by']).toBeUndefined()
    })

    test('sets basic protective headers', async () => {
        const res = await request(app).get('/')

        expect(res.headers['x-content-type-options']).toBe('nosniff')
    })
})

describe('TAW-16 CORS', () => {
    test('allows the configured frontend origin', async () => {
        const res = await request(app).get('/').set('Origin', allowedOrigin)

        expect(res.status).toBe(200)
        expect(res.headers['access-control-allow-origin']).toBe(allowedOrigin)
    })

    // With a fixed origin string, the cors package always answers with the configured origin.
    // The browser then compares it with the page's own origin and blocks the response on a mismatch.
    // So the check is: the header is never the evil origin and never the open wildcard.
    test('never allows other origins', async () => {
        const res = await request(app).get('/').set('Origin', evilOrigin)

        expect(res.headers['access-control-allow-origin']).not.toBe(evilOrigin)
        expect(res.headers['access-control-allow-origin']).not.toBe('*')
        expect(res.headers['access-control-allow-origin']).toBe(allowedOrigin)
    })

    test('never allows other origins in the preflight response either', async () => {
        const res = await request(app)
            .options('/api/products')
            .set('Origin', evilOrigin)
            .set('Access-Control-Request-Method', 'GET')

        expect(res.headers['access-control-allow-origin']).not.toBe(evilOrigin)
        expect(res.headers['access-control-allow-origin']).not.toBe('*')
    })

    test('answers the preflight request of the configured origin', async () => {
        const res = await request(app)
            .options('/api/products')
            .set('Origin', allowedOrigin)
            .set('Access-Control-Request-Method', 'GET')

        expect(res.status).toBeLessThan(300)
        expect(res.headers['access-control-allow-origin']).toBe(allowedOrigin)
    })

    test('requests without an Origin header (Postman, curl) still work', async () => {
        const res = await request(app).get('/')

        expect(res.status).toBe(200)
    })
})

describe('TAW-16 request body size limit', () => {
    const loginWithPasswordOf = (kilobytes) =>
        request(app)
            .post('/api/auth/login')
            .send({ email: 'user@example.com', password: 'x'.repeat(kilobytes * 1024) })

    test('rejects a body above the limit with 413 in the { status, message } format', async () => {
        const res = await loginWithPasswordOf(400)

        expect(res.status).toBe(413)
        expect(res.body.status).toBe('fail')
        expect(res.body.message).toEqual(expect.any(String))
    })

    test('a body below the limit is not rejected for its size', async () => {
        const res = await loginWithPasswordOf(100)

        // 100 KB passes the size limit, then fails the normal validation (password is too long)
        expect(res.status).toBe(400)
        expect(res.body.message).toBe('validation error')
    })
})
