const { z } = require("zod");

const PRODUCT_SORTS = ["newest", "price_asc", "price_desc"]
const INT_MAX = 2147483647 // largest value of a Postgres integer column

// An empty value (?page=&categoryId=) counts as "not sent": Number("") would otherwise become 0.
const dropBlankValues = (query) => {
    if (!query || typeof query !== "object") return query
    return Object.fromEntries(
        Object.entries(query).filter(([, value]) => !(typeof value === "string" && value.trim() === ""))
    )
}

const createProductSchema = z.object({
    body: z.object({
        title: z.string(),
        description: z.string().optional(),
        price: z.number().positive(),
        category_id: z.number().int(),
        image: z.string(),
        is_active: z.boolean()
    })
})

const getProductByIdAndDeleteSchema = z.object({
    params: z.object({
        id: z.string().regex(/^\d+$/)
    })
})

const updateProductSchema = z.object({
    body: z.object({
        title: z.string().optional(),
        description: z.string().optional(),
        price: z.number().positive().optional(),
        category_id: z.number().int().optional(),
        image: z.string().optional(),
        is_active: z.boolean().optional()
    }),
    params: z.object({
        id: z.string().regex(/^\d+$/)
    })
})

const productQuerySchema = z.object({
    query: z.preprocess(dropBlankValues, z.object({
        page: z.coerce.number().int().min(1).max(1000000).default(1),
        limit: z.coerce.number().int().min(1).max(50).default(10),
        search: z.string().trim().optional(),
        categoryId: z.coerce.number().int().min(1).max(INT_MAX).optional(),
        minPrice: z.coerce.number().min(0).optional(),
        maxPrice: z.coerce.number().min(0).optional(),
        sort: z.enum(PRODUCT_SORTS).default("newest")
    }).refine(
        (q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice,
        { message: "minPrice cannot be greater than maxPrice", path: ["minPrice"] }
    ))
})


module.exports = { createProductSchema, getProductByIdAndDeleteSchema, updateProductSchema, productQuerySchema }