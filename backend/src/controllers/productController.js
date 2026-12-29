const prisma = require("../config/prisma")
const { asyncHandler } = require('../utils/asyncHandler')
const { AppError } = require('../utils/AppError')

const createProduct = asyncHandler(async (req, res) => {
    const { title, description, price, category_id, image, is_active } = req.body
    const created_by = req.user.id
    const product = await prisma.product.create({
        "data": {
            title,
            description,
            price,
            category_id,
            image,
            is_active,
            created_by
        }
    })

    return res.status(201).json({
        "message": "Created a new product in database with succesfully!",
        product
    })

}
)

// Always a fixed order, so a product cannot show up on two pages or get lost between them.
// The last key (id) breaks ties between products that are equal in the first key.
const PRODUCT_ORDER_BY = {
    newest: [{ created_at: 'desc' }, { id: 'desc' }],
    price_asc: [{ price: 'asc' }, { id: 'desc' }],
    price_desc: [{ price: 'desc' }, { id: 'desc' }]
}

const getAllProducts = asyncHandler(async (req, res) => {
    // Already validated and converted to numbers by productQuerySchema (see validationMiddleware)
    const { page, limit, search, categoryId, minPrice, maxPrice, sort } = req.validated.query
    const where = { is_active: true }
    const skip = (page - 1) * limit

    if (search) {
        where.title = { contains: search, mode: 'insensitive' }
    }

    if (categoryId !== undefined) {
        where.category_id = categoryId
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
        where.price = {}
        if (minPrice !== undefined) where.price.gte = minPrice
        if (maxPrice !== undefined) where.price.lte = maxPrice
    }
    const [products, totalProducts] = await Promise.all([prisma.product.findMany({
        include: { category: true },
        where,
        orderBy: PRODUCT_ORDER_BY[sort],
        skip,
        take: limit

    }), prisma.product.count({
        where
    })])
    return res.status(200).json({
        "message": "Getting products with successfully!",
        products,
        pagination: {
            total: totalProducts,
            page,
            limit,
            totalPages: Math.ceil(totalProducts / limit)
        }
    })

}
)

const getProductById = asyncHandler(async (req, res) => {
    let id = parseInt(req.params.id)
    const product = await prisma.product.findFirst({
        where: { id, is_active: true },
        include: { category: true }
    })
    if (!product) {
        throw new AppError(`product could'nt found or inactive with this ${id} id in database`, 404)
    }
    return res.status(200).json({
        "message": "Getting product with succesfully!",
        product
    })
})

const updateProduct = asyncHandler(async (req, res) => {
    let id = parseInt(req.params.id)
    const { title, description, price, category_id, image, is_active } = req.body
    const updatedProduct = await prisma.product.update({
        where: { id },
        "data": {
            title,
            description,
            price,
            category_id,
            image,
            is_active,
        }
    })
    return res.status(200).json({
        "message": "update product with succesfully!",
        updatedProduct
    })
})

const deleteProduct = asyncHandler(async (req, res) => {
    let id = parseInt(req.params.id)
    const orderItem = await prisma.orderItem.findFirst({
        where: { product_id: id }
    })
    let deletedProduct;
    if (orderItem) {
        deletedProduct = await prisma.product.update({
            where: { id },
            data: {
                is_active: false
            }
        })
    } else {
        deletedProduct = await prisma.product.delete({
            where: { id }
        })
    }
    return res.status(200).json({
        "message": "Delete product with succesfully!",
        deletedProduct
    })
}
)
module.exports = { createProduct, getAllProducts, getProductById, updateProduct, deleteProduct }