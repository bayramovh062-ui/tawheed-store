const rateLimit = require('express-rate-limit')

const createLimiter = (windowMs, limit) => {
    return rateLimit({
        windowMs,
        limit,
        message: {
            status: "fail",
            message: 'Too many requests from this IP, please try again later.'
        }
    })
}

module.exports = createLimiter