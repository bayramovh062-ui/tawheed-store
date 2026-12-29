jest.mock('../src/config/prisma', () => ({
    product: { findMany: jest.fn(), count: jest.fn() },
}))

const request = require('supertest')
const app = require('../src/app')
const prisma = require('../src/config/prisma')

const get = (query = '') => request(app).get(`/api/products${query}`)
const lastFindManyArgs = () => prisma.product.findMany.mock.calls.at(-1)[0]

beforeEach(() => {
    prisma.product.findMany.mockReset().mockResolvedValue([])
    prisma.product.count.mockReset().mockResolvedValue(0)
})

describe('TAW-14 GET /api/products query validation', () => {
    test('uses the defaults: page 1, limit 10, newest first, id as tie-breaker', async () => {
        const res = await get()

        expect(res.status).toBe(200)
        expect(lastFindManyArgs()).toMatchObject({
            skip: 0,
            take: 10,
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
            where: { is_active: true },
        })
        expect(res.body.pagination).toEqual({ total: 0, page: 1, limit: 10, totalPages: 0 })
        expect(res.body).toHaveProperty('products')
        expect(res.body).toHaveProperty('message')
    })

    test('converts the query strings to numbers', async () => {
        await get('?page=3&limit=20&categoryId=4&minPrice=10&maxPrice=99.5')

        expect(lastFindManyArgs()).toMatchObject({
            skip: 40,
            take: 20,
            where: { is_active: true, category_id: 4, price: { gte: 10, lte: 99.5 } },
        })
    })

    test.each([
        ['limit=100000'],
        ['limit=51'],
        ['limit=0'],
        ['limit=abc'],
        ['page=-5'],
        ['page=0'],
        ['page=1.5'],
        ['page=abc'],
        ['categoryId=abc'],
        ['categoryId=0'],
        ['categoryId=99999999999'],
        ['minPrice=abc'],
        ['maxPrice=-1'],
        ['sort=hack'],
        ['sort=price_asc&sort=price_desc'],
    ])('rejects ?%s with 400, not 500', async (query) => {
        const res = await get(`?${query}`)

        expect(res.status).toBe(400)
        expect(res.body.message).toBe('validation error')
        expect(prisma.product.findMany).not.toHaveBeenCalled()
    })

    test('rejects minPrice greater than maxPrice, accepts equal values', async () => {
        const bad = await get('?minPrice=100&maxPrice=50')
        expect(bad.status).toBe(400)

        const ok = await get('?minPrice=50&maxPrice=50')
        expect(ok.status).toBe(200)
    })

    test('treats empty values as not sent', async () => {
        const res = await get('?page=&limit=&categoryId=&minPrice=')

        expect(res.status).toBe(200)
        expect(lastFindManyArgs()).toMatchObject({ skip: 0, take: 10 })
        expect(lastFindManyArgs().where).toEqual({ is_active: true })
    })

    test.each([
        ['price_asc', [{ price: 'asc' }, { id: 'desc' }]],
        ['price_desc', [{ price: 'desc' }, { id: 'desc' }]],
        ['newest', [{ created_at: 'desc' }, { id: 'desc' }]],
    ])('sort=%s gives a fixed order', async (sort, orderBy) => {
        const res = await get(`?sort=${sort}`)

        expect(res.status).toBe(200)
        expect(lastFindManyArgs().orderBy).toEqual(orderBy)
    })

    test('keeps the search filter and calculates totalPages', async () => {
        prisma.product.count.mockResolvedValue(25)

        const res = await get('?search=%20phone%20&limit=10')

        expect(lastFindManyArgs().where.title).toEqual({ contains: 'phone', mode: 'insensitive' })
        expect(res.body.pagination).toEqual({ total: 25, page: 1, limit: 10, totalPages: 3 })
    })
})
