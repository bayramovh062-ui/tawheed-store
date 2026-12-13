const createLimiter = require('../utils/createLimiter')
const limiter = createLimiter(15 * 60 * 1000, 10)

module.exports = { limiter }