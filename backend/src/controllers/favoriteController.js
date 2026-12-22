const prisma = require("../config/prisma");
const { asyncHandler } = require("../utils/asyncHandler");

const getFavoritesById = asyncHandler(async (req, res) => {
    const id = Number(req.params.id)
    const favorites = await prisma.favorite.findMany({
        where: { user_id: id },
        include: { product: true }
    })

    return res.status(200).json({
        "message": 'Getting favorite products with successfully !',
        favorites
    })
})

const postFavorites = asyncHandler(async (req, res) => {
    const user_id = req.user.id;
    const { product_id } = req.body;
    const isProductExists = await prisma.product.findUnique({
        where: { id: product_id }
    });
    if (!isProductExists || isProductExists.is_active === false) {
        return res.status(404).json({ message: 'Product not found.' });
    }
    const existingFavorite = await prisma.favorite.findFirst({
        where: { user_id, product_id }
    });
    if (existingFavorite) {
        return res.status(200).json({ message: 'Favorite product added successfully !' });
    }
    const favorite = await prisma.favorite.create({
        data: { user_id, product_id }
    });
    return res.status(201).json({
        "message": 'Favorite product added successfully !',
        favorite
    })
})

const deleteFavorite = asyncHandler(async (req, res) => {
    const product_id = Number(req.params.id);
    const user_id = req.user.id;
    const favorite = await prisma.favorite.findFirst({
        where: { user_id, product_id }
    });
    if (!favorite) {
        return res.status(404).json({ message: 'Favorite product not found.' });
    }
    await prisma.favorite.delete({
        where: { id: favorite.id }
    });
    return res.status(200).json({
        "message": 'Favorite product deleted successfully !'
    });
})

module.exports = { getFavoritesById, postFavorites, deleteFavorite }