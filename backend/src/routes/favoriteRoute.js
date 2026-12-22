const express = require('express')
const { authenticateToken } = require('../middlewares/authMiddleware')
const { validationMiddleware } = require('../middlewares/validationMiddleware')
const { getAndDeleteFavoriteByIdSchema, postFavoriteSchema } = require('../schemas/favoriteSchema')
const { getFavoritesById, postFavorites, deleteFavorite } = require('../controllers/favoriteController')
const { accessMiddleware } = require('../middlewares/accesMiddleware')
const route = express.Router()

route.get('/:id', authenticateToken, validationMiddleware(getAndDeleteFavoriteByIdSchema), accessMiddleware, getFavoritesById)
route.post('/', authenticateToken, validationMiddleware(postFavoriteSchema), postFavorites)
route.delete('/:id', authenticateToken, validationMiddleware(getAndDeleteFavoriteByIdSchema), deleteFavorite)

module.exports = route