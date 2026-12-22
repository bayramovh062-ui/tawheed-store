const { z } = require('zod')

const registerSchema = z.object({
    body: z.object({
        email: z.string().trim().email(),
        password: z.string().min(8).refine(p => Buffer.byteLength(p, 'utf-8') <= 72, {
            message: 'Password must be at most 72 bytes long'
        }),
        name: z.string().trim().min(1),
        last_name: z.string().trim().min(1),
        location: z.string().optional()
    })
})

const loginSchema = z.object({
    body: z.object({
        email: z.string().trim().email(),
        password: z.string().min(8).refine(p => Buffer.byteLength(p, 'utf-8') <= 72, {
            message: 'Password must be at most 72 bytes long'
        }),
    })
})

module.exports = { registerSchema, loginSchema }