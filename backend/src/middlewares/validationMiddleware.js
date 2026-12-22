const validationMiddleware = (schema) => (req, res, next) => {
    try {
        const parsedData = schema.parse({
            body: req.body || {},
            params: req.params || {},
            query: req.query || {}
        })
        req.body = { ...req.body, ...parsedData.body }
        next()
    } catch (error) {
        next(error)
    }
}

module.exports = { validationMiddleware }