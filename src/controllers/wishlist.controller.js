const { WishlistSql, ProductSql, ProductImageSql, ProductVariantSql } = require("../models/sql");

exports.getWishlist = async (req, res) => {
    try {
        const userId = req.user ? req.user.id : req.query.userId;
        if (!userId) return res.status(400).json({ success: false, message: "User ID required" });

        const wishlistItems = await WishlistSql.findAll({
            where: { user_id: userId },
            include: [{
                model: ProductSql,
                as: 'product',
                attributes: ['id', 'productName', 'sku', 'basePriceSelling'],
                include: [
                    {
                        model: ProductImageSql,
                        as: 'images',
                        attributes: ['id', 'thumbnail', 'longImage']
                    },
                    {
                        model: ProductVariantSql,
                        as: 'variants',
                        attributes: ['id', 'size', 'sku', 'mrp', 'sellingPrice']
                    }
                ]
            }]
        });

        const products = wishlistItems.map(item => {
            if (!item.product) return null;
            const p = item.product.toJSON();
            return {
                _id: p.id,
                id: p.id,
                productName: p.productName,
                sku: p.sku,
                price: p.basePriceSelling || (p.variants && p.variants[0] ? p.variants[0].sellingPrice : 0),
                images: p.images || []
            };
        }).filter(Boolean);

        res.status(200).json({
            success: true,
            data: {
                user: userId,
                products: products
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.toggleWishlist = async (req, res) => {
    try {
        const { productId } = req.body;
        const userId = req.user ? req.user.id : req.body.userId;

        if (!userId) return res.status(400).json({ success: false, message: "User login required for wishlist" });
        if (!productId) return res.status(400).json({ success: false, message: "Product ID is required" });

        const existing = await WishlistSql.findOne({
            where: {
                user_id: userId,
                product_id: productId
            }
        });

        let action = 'added';
        if (existing) {
            await existing.destroy();
            action = 'removed';
        } else {
            await WishlistSql.create({
                user_id: userId,
                product_id: productId
            });
            action = 'added';
        }

        // Fetch the updated wishlist to return it in the exact same format
        const wishlistItems = await WishlistSql.findAll({
            where: { user_id: userId },
            include: [{
                model: ProductSql,
                as: 'product',
                attributes: ['id', 'productName', 'sku', 'basePriceSelling'],
                include: [
                    {
                        model: ProductImageSql,
                        as: 'images',
                        attributes: ['id', 'thumbnail', 'longImage']
                    },
                    {
                        model: ProductVariantSql,
                        as: 'variants',
                        attributes: ['id', 'size', 'sku', 'mrp', 'sellingPrice']
                    }
                ]
            }]
        });

        const products = wishlistItems.map(item => {
            if (!item.product) return null;
            const p = item.product.toJSON();
            return {
                _id: p.id,
                id: p.id,
                productName: p.productName,
                sku: p.sku,
                price: p.basePriceSelling || (p.variants && p.variants[0] ? p.variants[0].sellingPrice : 0),
                images: p.images || []
            };
        }).filter(Boolean);

        const updatedWishlist = {
            user: userId,
            products: products
        };

        res.status(200).json({
            success: true,
            message: `Product ${action} to wishlist`,
            data: updatedWishlist
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

