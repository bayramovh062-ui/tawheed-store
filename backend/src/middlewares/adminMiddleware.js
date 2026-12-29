const { AppError } = require("../utils/AppError")

const authorizeAdmin = (req, res, next) => {
    if (req.user) {
        if (req.user.role === "ADMIN") {
            return next()
        }
    }
    return next(new AppError("You are not authorized to access this route", 403))
}

module.exports = { authorizeAdmin }