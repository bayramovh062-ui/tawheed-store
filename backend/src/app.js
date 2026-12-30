const express = require("express")
const cors = require('cors')
const helmet = require('helmet');
const authRoutes = require('./routes/authRoutes')
const categoryRoutes = require('./routes/categoryRoutes')
const productRoutes = require('./routes/productRoutes')
const cartRoutes = require('./routes/cartRoutes')
const orderRoutes = require('./routes/orderRoutes')
const favoriteRoute = require('./routes/favoriteRoute')
const { AppError } = require("./utils/AppError")
const { globalErrorMiddleware } = require("./middlewares/errorMiddleware")
const env = require('./config/env')



const app = express()
app.use(helmet())
app.use(cors({
    origin: env.CLIENT_URL,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
}))
app.use(express.json({ limit: '300kb' }))
app.use('/api/auth', authRoutes)
app.use('/api/categories', categoryRoutes)
app.use('/api/products', productRoutes)
app.use('/api/cart', cartRoutes)
app.use('/api/order', orderRoutes)
app.use('/api/favorites', favoriteRoute)

app.get('/', (req, res) => {
    res.send('server working with succesfully')
})

app.use((req, res, next) => {
    next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404))
})

app.use(globalErrorMiddleware)

module.exports = app