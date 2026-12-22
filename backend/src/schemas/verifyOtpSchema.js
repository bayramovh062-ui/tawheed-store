const { default: z } = require("zod");

const verifyOtpSchema = z.object({
    body: z.object({
        email: z.string().trim().email(),
        otpCode: z.string().length(6)
    })
})

const resendOtpSchema = z.object({
    body: z.object({
        email: z.string().trim().email('Invalid email format')
    })
})


module.exports = {
    verifyOtpSchema,
    resendOtpSchema
}