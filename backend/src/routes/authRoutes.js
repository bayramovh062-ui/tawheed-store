const express = require('express')
const router = express.Router()
const { register, login, verifyOtp, resendOtp, me } = require('../controllers/authController')
const { authenticateToken } = require('../middlewares/authMiddleware')
const { limiter } = require('../middlewares/loginLimiter')
const { limiter: registerLimiter } = require('../middlewares/registerLimiter')
const { limiter: otpResendLimiter } = require('../middlewares/otpResendLimiter')
const { limiter: otpVerifyLimiter } = require('../middlewares/otpVerifyLimiter')
const { validationMiddleware } = require('../middlewares/validationMiddleware')
const { registerSchema, loginSchema } = require('../schemas/authSchema')
const { verifyOtpSchema, resendOtpSchema } = require('../schemas/verifyOtpSchema')

router.post('/register', registerLimiter, validationMiddleware(registerSchema), register)
router.post('/login', limiter, validationMiddleware(loginSchema), login)
router.get('/profile', authenticateToken, (req, res) => {
    res.status(200).json({
        "message": "the profile's data got with succesfully!",
        "user": req.user
    })
})
router.post('/verify-otp', otpVerifyLimiter, validationMiddleware(verifyOtpSchema), verifyOtp)
router.post('/resend-otp', otpResendLimiter, validationMiddleware(resendOtpSchema), resendOtp)
router.get('/me', authenticateToken, me)
module.exports = router