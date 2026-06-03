const { CartSql, CartItemSql, ProductSql, ProductImageSql } = require("../models/sql");

// Helper to fetch and format populated cart exactly like MongoDB
const getPopulatedCart = async (query) => {
    let cart = await CartSql.findOne({
        where: query,
        include: [
            {
                model: CartItemSql,
                as: 'items',
                include: [
                    {
                        model: ProductSql,
                        as: 'product',
                        include: [
                            {
                                model: ProductImageSql,
                                as: 'images'
                            }
                        ]
                    }
                ]
            }
        ],
        order: [[{ model: CartItemSql, as: 'items' }, 'created_on', 'ASC']]
    });

    if (!cart) return null;

    // Convert to plain JSON and format exactly like MongoDB
    const plainCart = cart.get({ plain: true });
    plainCart._id = plainCart.id;
    plainCart.user = plainCart.user_id || null;

    if (plainCart.items) {
        plainCart.items = plainCart.items.map(item => {
            const formattedItem = { ...item };
            formattedItem._id = item.id;
            formattedItem.product = item.product ? {
                ...item.product,
                _id: item.product.id,
                price: item.product.basePriceSelling
            } : null;
            return formattedItem;
        });
    }

    return plainCart;
};

// Helper to recalculate and update cart totals
const updateCartTotals = async (cartId) => {
    const items = await CartItemSql.findAll({ where: { cart_id: cartId } });
    
    let totalPrice = 0;
    let totalShipping = 0;
    let totalItems = 0;

    items.forEach(item => {
        totalPrice += Number(item.price) * Number(item.quantity);
        totalShipping += Number(item.shippingCost || 0);
        totalItems += Number(item.quantity);
    });

    await CartSql.update(
        { totalPrice, totalShipping, totalItems },
        { where: { id: cartId } }
    );
};

exports.getCart = async (req, res) => {
    try {
        const { userId, guestId } = req.query;
        const user = req.user ? req.user.id : userId;

        let query = {};
        if (user) query.user_id = user;
        else if (guestId) query.guestId = guestId;
        else return res.status(400).json({ success: false, message: "User or Guest ID required" });

        let cart = await getPopulatedCart(query);

        if (!cart) {
            return res.status(200).json({ success: true, data: { items: [], totalPrice: 0, totalShipping: 0, totalItems: 0 } });
        }

        res.status(200).json({ success: true, data: cart });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.addToCart = async (req, res) => {
    try {
        const { userId, guestId, product, variantId, quantity, price, mrp, weight, deliveryMethod, shippingCost } = req.body;
        const user = req.user ? req.user.id : userId;

        if (!user && !guestId) {
            return res.status(400).json({ success: false, message: "User or Guest ID required" });
        }

        let query = {};
        if (user) query.user_id = user;
        else query.guestId = guestId;

        let cart = await CartSql.findOne({ where: query });

        if (!cart) {
            cart = await CartSql.create({
                user_id: user || null,
                guestId: guestId || null
            });
        }

        // Check if item already exists in this cart
        // Match on productId and either weight or variantId
        let existingItem = await CartItemSql.findOne({
            where: {
                cart_id: cart.id,
                product_id: product,
                weight: weight || null
            }
        });

        if (!existingItem && variantId) {
            existingItem = await CartItemSql.findOne({
                where: {
                    cart_id: cart.id,
                    product_id: product,
                    variantId: variantId
                }
            });
        }

        if (existingItem) {
            // Update quantity and details
            await existingItem.update({
                quantity: existingItem.quantity + quantity,
                price: price,
                mrp: mrp || existingItem.mrp,
                deliveryMethod: deliveryMethod || existingItem.deliveryMethod,
                shippingCost: shippingCost !== undefined ? shippingCost : existingItem.shippingCost
            });
        } else {
            // Create new cart item
            await CartItemSql.create({
                cart_id: cart.id,
                product_id: product,
                variantId: variantId || null,
                quantity: quantity,
                price: price,
                mrp: mrp || 0.00,
                weight: weight || null,
                deliveryMethod: deliveryMethod || null,
                shippingCost: shippingCost || 0.00
            });
        }

        await updateCartTotals(cart.id);

        const populatedCart = await getPopulatedCart({ id: cart.id });

        res.status(200).json({ success: true, message: "Added to cart", data: populatedCart });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.removeFromCart = async (req, res) => {
    try {
        const { userId, guestId, itemId } = req.body;
        const user = req.user ? req.user.id : userId;

        let query = {};
        if (user) query.user_id = user;
        else query.guestId = guestId;

        const cart = await CartSql.findOne({ where: query });
        if (!cart) return res.status(404).json({ success: false, message: "Cart not found" });

        await CartItemSql.destroy({
            where: {
                id: itemId,
                cart_id: cart.id
            }
        });

        await updateCartTotals(cart.id);

        const populatedCart = await getPopulatedCart({ id: cart.id });
        res.status(200).json({ success: true, message: "Item removed", data: populatedCart });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.updateQuantity = async (req, res) => {
    try {
        const { userId, guestId, itemId, quantity } = req.body;
        const user = req.user ? req.user.id : userId;

        let query = {};
        if (user) query.user_id = user;
        else query.guestId = guestId;

        const cart = await CartSql.findOne({ where: query });
        if (!cart) return res.status(404).json({ success: false, message: "Cart not found" });

        const item = await CartItemSql.findOne({
            where: {
                id: itemId,
                cart_id: cart.id
            }
        });

        if (item) {
            if (quantity <= 0) {
                await item.destroy();
            } else {
                await item.update({ quantity });
            }
        }

        await updateCartTotals(cart.id);

        const populatedCart = await getPopulatedCart({ id: cart.id });
        res.status(200).json({ success: true, message: "Cart updated", data: populatedCart });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.mergeCart = async (req, res) => {
    try {
        const { guestId, userId } = req.body;
        const user = req.user ? req.user.id : userId;

        if (!guestId || !user) {
            return res.status(400).json({ success: false, message: "Guest ID and User ID required" });
        }

        const guestCart = await CartSql.findOne({ where: { guestId } });
        if (!guestCart) {
            return res.status(200).json({ success: true, message: "No guest cart to merge" });
        }

        const guestItems = await CartItemSql.findAll({ where: { cart_id: guestCart.id } });
        if (guestItems.length === 0) {
            await guestCart.destroy();
            return res.status(200).json({ success: true, message: "No guest cart items to merge" });
        }

        let userCart = await CartSql.findOne({ where: { user_id: user } });
        if (!userCart) {
            userCart = await CartSql.create({ user_id: user });
        }

        for (const guestItem of guestItems) {
            // See if user already has matching item
            let existingUserItem = await CartItemSql.findOne({
                where: {
                    cart_id: userCart.id,
                    product_id: guestItem.product_id,
                    weight: guestItem.weight || null
                }
            });

            if (!existingUserItem && guestItem.variantId) {
                existingUserItem = await CartItemSql.findOne({
                    where: {
                        cart_id: userCart.id,
                        product_id: guestItem.product_id,
                        variantId: guestItem.variantId
                    }
                });
            }

            if (existingUserItem) {
                await existingUserItem.update({
                    quantity: existingUserItem.quantity + guestItem.quantity
                });
                await guestItem.destroy();
            } else {
                // Move item to user cart
                await guestItem.update({ cart_id: userCart.id });
            }
        }

        await updateCartTotals(userCart.id);
        await guestCart.destroy();

        const populatedCart = await getPopulatedCart({ id: userCart.id });

        res.status(200).json({ success: true, message: "Carts merged successfully", data: populatedCart });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};
