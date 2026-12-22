const prisma = require("../config/prisma");


const accessMiddleware = async (req, res, next) => {
    if (req.user.id !== Number(req.params.id)) {
        return res.status(403).json({ message: 'Access denied. You can only access your own favorites.' })
    }
    return next()
}

module.exports = { accessMiddleware }