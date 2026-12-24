const prisma = require('../config/prisma')
const { asyncHandler } = require('../utils/asyncHandler')
const { AppError } = require('../utils/AppError')
const env = require('../config/env')


const checkOut = asyncHandler(async (req, res) => {
    const { payment_method, delivery_location, contact_phone } = req.body
    const user_id = req.user.id

    // Everything (read, validate, write) happens in one transaction.
    // Any `throw` inside rolls back all changes, including item price updates.
    const { order, priceChanged } = await prisma.$transaction(async (tx) => {
        const cart = await tx.order.findFirst({
            where: { status: 'PENDING', user_id },
            include: { items: { include: { product: true } } }
        })
        if (!cart) {
            throw new AppError("You don't have any order in your cart.", 404)
        }
        if (cart.items.length === 0) {
            throw new AppError('Your cart is empty', 400)
        }

        let priceChanged = false
        let total_amount = 0

        // 1. Validate every item first
        for (const item of cart.items) {
            if (!item.product.is_active) {
                throw new AppError(`Product "${item.product.title}" is not available.`, 400)
            }
            if (item.product_price !== item.product.price) {
                priceChanged = true
                await tx.orderItem.update({
                    where: { id: item.id },
                    data: { product_price: item.product.price }
                })
            }
            total_amount += item.product.price * item.product_quantity
        }
        total_amount = Math.round(total_amount * 100) / 100

        // 2. Last step: conditional write. If two checkouts run in parallel,
        // only one finds the order still PENDING (count === 1); the other gets count === 0.
        const { count } = await tx.order.updateMany({
            where: { id: cart.id, status: 'PENDING' },
            data: {
                status: 'PROCESSING',
                payment_method,
                delivery_location,
                contact_phone,
                total_amount,
                updated_at: new Date()
            }
        })
        if (count === 0) {
            throw new AppError('This order has already been checked out.', 409)
        }

        const order = await tx.order.findUnique({ where: { id: cart.id } })
        return { order, priceChanged }
    })

    // Respond only after the transaction has finished
    const body = {
        message: 'Checkout completed successfully',
        order,
        priceChanged
    }

    if (payment_method === 'CARD') {
        const text = `Salam, mən ${order.id} nömrəli sifarişin ödənişini kartla etmək istəyirəm. Məbləğ: ${order.total_amount} AZN.`
        body.message = 'Redirecting to WhatsApp for payment...'
        body.redirect_url = `https://wa.me/${env.ADMIN_PHONE}?text=${encodeURIComponent(text)}`
    }

    return res.status(200).json(body)
})




const getAllOrders = asyncHandler(async (req, res) => {
    const orders = await prisma.order.findMany({
        where: { status: { not: 'PENDING' } },
        include: { user: { select: { id: true, name: true, last_name: true, email: true } }, items: { include: { product: true } } }
    })

    if (orders.length === 0) {
        return res.status(200).json({
            "message": "There is no any order in database",
            orders
        })
    }
    return res.status(200).json({
        "message": "getting all orders with succesfully",
        orders
    })
})

const updateOrderStatus = asyncHandler(async (req, res) => {
    const { status } = req.body
    const id = Number(req.params.id)
    const order = await prisma.order.findUnique({
        where: { id }
    })
    if (!order) {
        return res.status(404).json({
            "message": `We couldn't found any order with this ${id} id in database`
        })
    }

    const allowedTransitions = {
        PROCESSING: ['PAID', 'CANCELLED'],
        PAID: ['SHIPPED', 'CANCELLED'],
        SHIPPED: ['DELIVERED'],
    }

    const allowed = allowedTransitions[order.status] || []

    if (!allowed.includes(status)) {
        const message = allowed.length === 0
            ? `You can't update status of ${order.status} order`
            : `Invalid status update for ${order.status} order. You can only update status to ${allowed.join(' or ')}`
        return res.status(400).json({ message })
    }
    const updatedOrder = await prisma.order.update({
        where: { id },
        data: {
            status,
            updated_at: new Date()
        }
    })

    return res.status(200).json({
        "message": `updated order's status from ${order.status} to ${updatedOrder.status} with succesfully`,
        "order": updatedOrder
    }
    )
})

const getUserOrderHistory = asyncHandler(async (req, res) => {
    const user_id = req.user.id
    const orders = await prisma.order.findMany({
        where: { user_id, status: { not: 'PENDING' } },
        include: { items: { include: { product: true } } }
    })
    if (orders.length === 0) {
        return res.status(200).json({
            "message": "You don't have any order history",
            orders
        })
    }
    return res.status(200).json({
        "message": "getting orders history successfully",
        orders
    })
})
module.exports = { checkOut, getAllOrders, updateOrderStatus, getUserOrderHistory }
