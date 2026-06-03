const { ReviewSql, UserSql, ProductSql } = require('../models/sql');
const redis = require("../utils/redis.util");

const REVIEW_CACHE_PREFIX = "reviews:product:";

const invalidateReviewCache = async (productId) => {
    try {
        if (productId) {
            await redis.del(`${REVIEW_CACHE_PREFIX}${productId}`);
        }
    } catch (err) {
        console.error("Review Cache Invalidation Error:", err);
    }
};

// Add a new review
exports.addReview = async (req, res) => {
    try {
        const { productId, rating, reviewText } = req.body;
        const userId = req.user.id;

        // Check for existing review
        const existingReview = await ReviewSql.findOne({
            where: {
                product_id: productId,
                user_id: userId
            }
        });
        if (existingReview) {
            return res.status(400).json({ success: false, message: "You have already reviewed this product" });
        }

        // Handle Images
        let images = [];
        if (req.files && req.files.length > 0) {
            images = req.files.map(file => `/reviews-upload/${file.filename}`);
        }

        const review = await ReviewSql.create({
            product_id: productId,
            user_id: userId,
            rating,
            reviewText,
            images,
            status: 'PENDING'
        });

        // Invalidate cache
        await invalidateReviewCache(productId);

        // Fetch populated review details
        const populatedReview = await ReviewSql.findByPk(review.id, {
            include: [{
                model: UserSql,
                as: 'user',
                attributes: ['id', 'first_name', 'middle_name', 'last_name', 'profile_image']
            }]
        });

        const plain = populatedReview.toJSON();
        if (plain.user) {
            plain.user_id = {
                id: plain.user.id,
                _id: plain.user.id,
                name: `${plain.user.first_name} ${plain.user.middle_name || ''} ${plain.user.last_name}`.trim().replace(/\s+/g, ' '),
                profile_image: plain.user.profile_image
            };
            delete plain.user;
        }

        res.status(201).json({
            success: true,
            message: "Review submitted successfully!",
            data: plain
        });

    } catch (error) {
        console.error("Add Review Error:", error);
        res.status(500).json({ success: false, message: "Failed to submit review" });
    }
};

// Get Reviews for a Product (Public)
exports.getProductReviews = async (req, res) => {
    try {
        const { productId } = req.params;
        const cacheKey = `${REVIEW_CACHE_PREFIX}${productId}`;

        const cached = await redis.get(cacheKey);
        if (cached) return res.status(200).json({ success: true, data: cached, message: "Reviews fetched from cache" });

        // Fetch only APPROVED reviews for public
        const reviews = await ReviewSql.findAll({
            where: {
                product_id: productId,
                status: 'APPROVED'
            },
            include: [{
                model: UserSql,
                as: 'user',
                attributes: ['id', 'first_name', 'middle_name', 'last_name', 'email']
            }],
            order: [['created_on', 'DESC']]
        });

        const formattedReviews = reviews.map(r => {
            const plain = r.toJSON();
            if (plain.user) {
                plain.user_id = {
                    id: plain.user.id,
                    _id: plain.user.id,
                    name: `${plain.user.first_name} ${plain.user.middle_name || ''} ${plain.user.last_name}`.trim().replace(/\s+/g, ' '),
                    email: plain.user.email
                };
                delete plain.user;
            }
            return plain;
        });

        await redis.set(cacheKey, formattedReviews, 3600);

        res.status(200).json({
            success: true,
            data: formattedReviews
        });
    } catch (error) {
        console.error("Get Product Reviews Error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch reviews" });
    }
};

// Get All Reviews (Admin)
exports.getAllReviews = async (req, res) => {
    try {
        const { status } = req.query;
        const filter = {};
        if (status) filter.status = status;

        const reviews = await ReviewSql.findAll({
            where: filter,
            include: [
                {
                    model: ProductSql,
                    as: 'product',
                    attributes: ['id', 'productName', 'sku']
                },
                {
                    model: UserSql,
                    as: 'user',
                    attributes: ['id', 'first_name', 'middle_name', 'last_name', 'email']
                }
            ],
            order: [['created_on', 'DESC']]
        });

        const formattedReviews = reviews.map(r => {
            const plain = r.toJSON();
            if (plain.user) {
                plain.user_id = {
                    id: plain.user.id,
                    _id: plain.user.id,
                    name: `${plain.user.first_name} ${plain.user.middle_name || ''} ${plain.user.last_name}`.trim().replace(/\s+/g, ' '),
                    email: plain.user.email
                };
                delete plain.user;
            }
            if (plain.product) {
                plain.product_id = {
                    id: plain.product.id,
                    _id: plain.product.id,
                    productName: plain.product.productName,
                    sku: plain.product.sku
                };
                delete plain.product;
            }
            return plain;
        });

        res.status(200).json({
            success: true,
            data: formattedReviews
        });
    } catch (error) {
        console.error("Admin Get Reviews Error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch reviews" });
    }
};

// Update Review Status (Admin)
exports.updateReviewStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        const review = await ReviewSql.findByPk(id);

        if (!review) {
            return res.status(404).json({ success: false, message: "Review not found" });
        }

        review.status = status;
        await review.save();

        await invalidateReviewCache(review.product_id);

        res.status(200).json({
            success: true,
            message: `Review ${status.toLowerCase()}`,
            data: review
        });
    } catch (error) {
        console.error("Update Review Status Error:", error);
        res.status(500).json({ success: false, message: "Failed to update status" });
    }
};

// Update Review (Admin)
exports.updateReview = async (req, res) => {
    try {
        const { id } = req.params;
        const { rating, review_text, status } = req.body;

        const review = await ReviewSql.findByPk(id);
        if (!review) {
            return res.status(404).json({ success: false, message: "Review not found" });
        }

        if (rating) review.rating = rating;
        if (review_text) review.reviewText = review_text;
        if (status) review.status = status;

        if (req.files && req.files.length > 0) {
            const newImages = req.files.map(file => `/reviews-upload/${file.filename}`);
            review.images = [...(review.images || []), ...newImages];
        }

        await review.save();
        await invalidateReviewCache(review.product_id);

        res.status(200).json({
            success: true,
            message: "Review updated successfully",
            data: review
        });
    } catch (error) {
        console.error("Update Review Error:", error);
        res.status(500).json({ success: false, message: "Failed to update review" });
    }
};

// Delete Review
exports.deleteReview = async (req, res) => {
    try {
        const { id } = req.params;
        const review = await ReviewSql.findByPk(id);
        if (review) {
            const productId = review.product_id;
            await review.destroy();
            await invalidateReviewCache(productId);
        }
        res.status(200).json({ success: true, message: "Review deleted successfully" });
    } catch (error) {
        console.error("Delete Review Error:", error);
        res.status(500).json({ success: false, message: "Failed to delete review" });
    }
};

