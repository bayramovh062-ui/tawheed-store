const { default: z } = require("zod");

const getAndDeleteFavoriteByIdSchema = z.object({
    params: z.object({
        id: z.string().regex(/^\d+$/)
    })
})

const postFavoriteSchema = z.object({
    body: z.object({
        product_id: z.number().int().positive()
    })
})

module.exports = { getAndDeleteFavoriteByIdSchema, postFavoriteSchema }