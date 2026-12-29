require('dotenv').config()
const { z } = require('zod')

const envSchema = z.object({
    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, 'must be a postgresql:// URL'),
    JWT_SECRET: z.string().min(1),
    EMAIL_USER: z.string().email(),
    EMAIL_PASS: z.string().min(1),
    ADMIN_PHONE: z.string().regex(/^[1-9]\d{7,14}$/, 'digits only with country code, without +'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    CLIENT_URL: z.string().url().default('http://localhost:5173'),
})

const result = envSchema.safeParse(process.env)

if (!result.success) {
    const list = result.error.issues
        .map(i => `  - ${i.path.join('.')}: ${i.message}`)
        .join('\n')
    console.error(`FATAL ERROR: invalid environment variables:\n${list}`)
    process.exit(1)
}

module.exports = result.data