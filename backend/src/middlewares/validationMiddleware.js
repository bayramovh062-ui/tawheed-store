const validationMiddleware = (schema) => (req, res, next) => {
    try {
        const parsedData = schema.parse({
            body: req.body || {},
            params: req.params || {},
            query: req.query || {}
        })
        // Express 5: req.query is read-only, so the parsed (typed) result is kept here
        req.validated = parsedData
        next()
    } catch (error) {
        next(error)
    }
}

module.exports = { validationMiddleware }