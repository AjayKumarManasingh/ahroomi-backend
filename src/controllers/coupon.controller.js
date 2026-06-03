const { CouponSql, CouponUsageLogSql, UserSql, ProductSql, CategorySql, ProductVariantSql, NotificationSql } = require('../models/sql');
const { Op } = require('sequelize');
const XLSX = require('xlsx');
const fs = require('fs');

// Helper function to log coupon usage
async function logCouponUsage(couponCode, couponId, userId, orderId, orderAmount, discountAmount, finalAmount, status, failureReason) {
    try {
        await CouponUsageLogSql.create({
            couponCode: couponCode.toUpperCase(),
            couponId: couponId || null,
            userId,
            orderId: orderId || null,
            orderAmount: orderAmount || 0,
            discountAmount: discountAmount || 0,
            finalAmount: finalAmount || 0,
            status,
            failureReason
        });
    } catch (err) {
        console.error('Error logging coupon usage:', err);
    }
}

// ==================== APPLY COUPON LOGIC ====================
exports.applyCoupon = async (req, res) => {
    try {
        const { couponCode, userId, cartItems } = req.body;

        // Validation
        if (!couponCode || !userId || !cartItems || !Array.isArray(cartItems)) {
            return res.status(400).json({
                valid: false,
                message: 'Invalid request. couponCode, userId, and cartItems are required.'
            });
        }

        // 1. Find coupon
        const coupon = await CouponSql.findOne({ where: { code: couponCode.toUpperCase() } });
        if (!coupon) {
            await logCouponUsage(couponCode, null, userId, null, 0, 0, 0, 'FAILED', 'Coupon not found');
            return res.status(404).json({
                valid: false,
                message: 'Invalid coupon code'
            });
        }

        // 2. Check approval status
        if (coupon.approvalStatus !== 'APPROVED') {
            await logCouponUsage(couponCode, coupon.id, userId, null, 0, 0, 0, 'FAILED', 'Coupon not approved');
            return res.status(400).json({
                valid: false,
                message: 'This coupon is not approved yet'
            });
        }

        // 3. Check if active
        if (!coupon.isActive) {
            await logCouponUsage(couponCode, coupon.id, userId, null, 0, 0, 0, 'FAILED', 'Coupon is inactive');
            return res.status(400).json({
                valid: false,
                message: 'This coupon is no longer active'
            });
        }

        // 4. Check validity dates
        const now = new Date();
        if (now < coupon.validFrom || now > coupon.validTo) {
            await logCouponUsage(couponCode, coupon.id, userId, null, 0, 0, 0, 'FAILED', 'Coupon expired or not yet valid');
            return res.status(400).json({
                valid: false,
                message: 'This coupon is not valid at this time'
            });
        }

        // 5. Check usage limits
        if (coupon.usageLimit !== null && coupon.currentUsageCount >= coupon.usageLimit) {
            await logCouponUsage(couponCode, coupon.id, userId, null, 0, 0, 0, 'FAILED', 'Usage limit exceeded');
            return res.status(400).json({
                valid: false,
                message: 'This coupon has reached its usage limit'
            });
        }

        // 6. Check per-user usage limit
        const userUsageCount = await CouponUsageLogSql.count({
            where: {
                couponId: coupon.id,
                userId: userId,
                status: 'APPLIED'
            }
        });

        if (userUsageCount >= coupon.usagePerUser) {
            await logCouponUsage(couponCode, coupon.id, userId, null, 0, 0, 0, 'FAILED', 'User usage limit exceeded');
            return res.status(400).json({
                valid: false,
                message: 'You have already used this coupon the maximum number of times'
            });
        }

        // 7. Calculate cart total using finalPrice
        let cartTotal = 0;
        const productIds = [];
        const categoryIds = [];

        for (const item of cartItems) {
            const product = await ProductSql.findByPk(item.productId, {
                include: [
                    {
                        model: CategorySql,
                        as: 'category'
                    },
                    {
                        model: ProductVariantSql,
                        as: 'variants'
                    }
                ]
            });
            if (!product) continue;

            // Find variant by SKU
            const variant = product.variants.find(v => v.sku === item.sku);
            if (!variant) continue;

            // Use finalPrice (after product discount)
            const itemPrice = parseFloat(variant.finalPrice || variant.sellingPrice || 0);
            cartTotal += itemPrice * item.quantity;

            productIds.push(product.id.toString());
            if (product.category) {
                categoryIds.push(product.category.id.toString());
            }
        }

        // 8. Check minimum order value
        if (cartTotal < parseFloat(coupon.minOrderValue || 0)) {
            await logCouponUsage(couponCode, coupon.id, userId, null, cartTotal, 0, cartTotal, 'FAILED', 'Minimum order value not met');
            return res.status(400).json({
                valid: false,
                message: `Minimum order value of ₹${coupon.minOrderValue} not met. Your cart total is ₹${cartTotal}`
            });
        }

        // 9. Check applicability
        if (coupon.applicableOn === 'product') {
            const hasApplicableProduct = coupon.applicableProductIds.some(id =>
                productIds.includes(id.toString())
            );
            if (!hasApplicableProduct) {
                await logCouponUsage(couponCode, coupon.id, userId, null, cartTotal, 0, cartTotal, 'FAILED', 'No applicable products in cart');
                return res.status(400).json({
                    valid: false,
                    message: 'This coupon is not applicable to the products in your cart'
                });
            }
        } else if (coupon.applicableOn === 'category') {
            const hasApplicableCategory = coupon.applicableCategoryIds.some(id =>
                categoryIds.includes(id.toString())
            );
            if (!hasApplicableCategory) {
                await logCouponUsage(couponCode, coupon.id, userId, null, cartTotal, 0, cartTotal, 'FAILED', 'No applicable categories in cart');
                return res.status(400).json({
                    valid: false,
                    message: 'This coupon is not applicable to the product categories in your cart'
                });
            }
        }

        // 10. Calculate discount
        let discountAmount = 0;
        const discountValue = parseFloat(coupon.discountValue || 0);
        if (coupon.discountType === 'percentage') {
            discountAmount = (cartTotal * discountValue) / 100;
            const maxDiscount = coupon.maxDiscountAmount ? parseFloat(coupon.maxDiscountAmount) : null;
            if (maxDiscount !== null && discountAmount > maxDiscount) {
                discountAmount = maxDiscount;
            }
        } else if (coupon.discountType === 'flat') {
            discountAmount = discountValue;
        }

        // Ensure discount doesn't exceed cart total
        if (discountAmount > cartTotal) {
            discountAmount = cartTotal;
        }

        const finalAmount = cartTotal - discountAmount;

        // Log successful application (without orderId yet)
        await logCouponUsage(couponCode, coupon.id, userId, null, cartTotal, discountAmount, finalAmount, 'APPLIED', null);

        return res.status(200).json({
            valid: true,
            couponCode: coupon.code,
            cartTotal: cartTotal,
            discountAmount: discountAmount,
            finalAmount: finalAmount,
            message: `Coupon applied successfully! You saved ₹${discountAmount}`
        });

    } catch (error) {
        console.error('Error applying coupon:', error);
        return res.status(500).json({
            valid: false,
            message: 'Error applying coupon: ' + error.message
        });
    }
};

// ==================== CREATE COUPON ====================
exports.createCoupon = async (req, res) => {
    try {
        const couponData = req.body;
        couponData.createdBy = req.user.id;
        couponData.approvalStatus = req.user.role === 'SUPER_ADMIN' ? 'APPROVED' : 'PENDING';
        couponData.isActive = req.user.role === 'SUPER_ADMIN' ? true : false;

        if (req.user.role === 'SUPER_ADMIN') {
            couponData.approvedBy = req.user.id;
            couponData.approvedAt = new Date();
        }

        if (couponData.code) couponData.code = couponData.code.toUpperCase().trim();

        const coupon = await CouponSql.create(couponData);

        // Send notification to SUPER_ADMIN if coupon needs approval
        if (req.user.role !== 'SUPER_ADMIN') {
            await NotificationSql.create({
                recipientRole: 'SUPER_ADMIN',
                type: 'APPROVAL_NEEDED',
                message: `New Coupon Pending Approval: ${coupon.code}`,
                metadata: {
                    entityId: coupon.id,
                    entityType: 'Coupon',
                    couponCode: coupon.code
                }
            });
        }

        return res.status(201).json({
            outcome: true,
            message: req.user.role === 'SUPER_ADMIN' ? 'Coupon created and approved' : 'Coupon created and pending approval',
            data: coupon
        });
    } catch (error) {
        console.error('Error creating coupon:', error);
        return res.status(500).json({
            outcome: false,
            message: 'Error creating coupon: ' + error.message
        });
    }
};

// ==================== GET ALL COUPONS ====================
exports.getAllCoupons = async (req, res) => {
    try {
        const { status, isActive } = req.query;
        const filter = {};

        if (status) filter.approvalStatus = status;
        if (isActive !== undefined) filter.isActive = isActive === 'true';

        const coupons = await CouponSql.findAll({
            where: filter,
            include: [
                { model: UserSql, as: 'creator', attributes: ['id', 'first_name', 'last_name', 'email'] },
                { model: UserSql, as: 'approver', attributes: ['id', 'first_name', 'last_name', 'email'] }
            ],
            order: [['created_on', 'DESC']]
        });

        const formatted = coupons.map(c => {
            const plain = c.toJSON();
            if (plain.creator) {
                plain.createdBy = {
                    id: plain.creator.id,
                    _id: plain.creator.id,
                    name: `${plain.creator.first_name} ${plain.creator.last_name}`.trim(),
                    email: plain.creator.email
                };
                delete plain.creator;
            }
            if (plain.approver) {
                plain.approvedBy = {
                    id: plain.approver.id,
                    _id: plain.approver.id,
                    name: `${plain.approver.first_name} ${plain.approver.last_name}`.trim(),
                    email: plain.approver.email
                };
                delete plain.approver;
            }
            return plain;
        });

        return res.status(200).json({
            outcome: true,
            data: formatted
        });
    } catch (error) {
        console.error('Error fetching coupons:', error);
        return res.status(500).json({
            outcome: false,
            message: 'Error fetching coupons: ' + error.message
        });
    }
};

// ==================== GET COUPON BY ID ====================
exports.getCouponById = async (req, res) => {
    try {
        const coupon = await CouponSql.findByPk(req.params.id, {
            include: [
                { model: UserSql, as: 'creator', attributes: ['id', 'first_name', 'last_name', 'email'] },
                { model: UserSql, as: 'approver', attributes: ['id', 'first_name', 'last_name', 'email'] }
            ]
        });

        if (!coupon) {
            return res.status(404).json({
                outcome: false,
                message: 'Coupon not found'
            });
        }

        const plain = coupon.toJSON();
        if (plain.creator) {
            plain.createdBy = {
                id: plain.creator.id,
                _id: plain.creator.id,
                name: `${plain.creator.first_name} ${plain.creator.last_name}`.trim(),
                email: plain.creator.email
            };
            delete plain.creator;
        }
        if (plain.approver) {
            plain.approvedBy = {
                id: plain.approver.id,
                _id: plain.approver.id,
                name: `${plain.approver.first_name} ${plain.approver.last_name}`.trim(),
                email: plain.approver.email
            };
            delete plain.approver;
        }

        // Fetch applicable products details
        if (plain.applicableProductIds && plain.applicableProductIds.length > 0) {
            const products = await ProductSql.findAll({
                where: { id: plain.applicableProductIds },
                attributes: ['id', 'productName']
            });
            plain.applicableProductIds = products.map(p => ({
                _id: p.id,
                id: p.id,
                productName: p.productName
            }));
        } else {
            plain.applicableProductIds = [];
        }

        // Fetch applicable categories details
        if (plain.applicableCategoryIds && plain.applicableCategoryIds.length > 0) {
            const categories = await CategorySql.findAll({
                where: { id: plain.applicableCategoryIds },
                attributes: ['id', 'categoryName']
            });
            plain.applicableCategoryIds = categories.map(c => ({
                _id: c.id,
                id: c.id,
                categoryName: c.categoryName
            }));
        } else {
            plain.applicableCategoryIds = [];
        }

        return res.status(200).json({
            outcome: true,
            data: plain
        });
    } catch (error) {
        console.error('Error fetching coupon:', error);
        return res.status(500).json({
            outcome: false,
            message: 'Error fetching coupon: ' + error.message
        });
    }
};

// ==================== UPDATE COUPON ====================
exports.updateCoupon = async (req, res) => {
    try {
        const coupon = await CouponSql.findByPk(req.params.id);
        if (!coupon) {
            return res.status(404).json({
                outcome: false,
                message: 'Coupon not found'
            });
        }

        // Only allow updates if pending or if super admin
        if (coupon.approvalStatus === 'APPROVED' && req.user.role !== 'SUPER_ADMIN') {
            return res.status(403).json({
                outcome: false,
                message: 'Cannot update approved coupon. Only Super Admin can modify approved coupons.'
            });
        }

        const allowedFields = [
            'code', 'description', 'discountType', 'discountValue', 'minOrderValue',
            'maxDiscountAmount', 'applicableOn', 'applicableProductIds',
            'applicableCategoryIds', 'usageLimit', 'usagePerUser', 'validFrom', 'validTo',
            'isActive'
        ];
        const updateData = {};
        for (const key of allowedFields) {
            if (req.body[key] !== undefined) {
                updateData[key] = req.body[key];
            }
        }
        if (updateData.code) updateData.code = updateData.code.toUpperCase().trim();

        await coupon.update(updateData);

        return res.status(200).json({
            outcome: true,
            message: 'Coupon updated successfully',
            data: coupon
        });
    } catch (error) {
        console.error('Error updating coupon:', error);
        return res.status(500).json({
            outcome: false,
            message: 'Error updating coupon: ' + error.message
        });
    }
};

// ==================== DELETE COUPON ====================
exports.deleteCoupon = async (req, res) => {
    try {
        const coupon = await CouponSql.findByPk(req.params.id);
        if (!coupon) {
            return res.status(404).json({
                outcome: false,
                message: 'Coupon not found'
            });
        }

        await coupon.destroy();

        return res.status(200).json({
            outcome: true,
            message: 'Coupon deleted successfully'
        });
    } catch (error) {
        console.error('Error deleting coupon:', error);
        return res.status(500).json({
            outcome: false,
            message: 'Error deleting coupon: ' + error.message
        });
    }
};

// ==================== BULK UPLOAD COUPONS ====================
exports.bulkUploadCoupons = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                outcome: false,
                message: 'No file uploaded'
            });
        }

        const filePath = req.file.path;
        const workbook = XLSX.readFile(filePath);
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

        if (jsonData.length === 0) {
            fs.unlinkSync(filePath);
            return res.status(400).json({
                outcome: false,
                message: 'File is empty'
            });
        }

        const results = {
            total: jsonData.length,
            success: 0,
            failed: 0,
            errors: []
        };

        for (let i = 0; i < jsonData.length; i++) {
            const row = jsonData[i];
            try {
                // Validate required fields
                if (!row.code || !row.discountType || !row.discountValue || !row.validFrom || !row.validTo) {
                    throw new Error('Missing required fields (code, discountType, discountValue, validFrom, validTo)');
                }

                // Validate discount type
                if (!['percentage', 'flat'].includes(row.discountType.toLowerCase())) {
                    throw new Error('Invalid discountType. Must be percentage or flat');
                }

                // Parse dates
                const validFrom = new Date(row.validFrom);
                const validTo = new Date(row.validTo);

                if (isNaN(validFrom.getTime()) || isNaN(validTo.getTime())) {
                    throw new Error('Invalid date format. Use YYYY-MM-DD');
                }

                // Parse product and category IDs
                const applicableProductIds = row.applicableProductIds
                    ? row.applicableProductIds.split(',').map(id => parseInt(id.trim())).filter(id => !isNaN(id))
                    : [];

                const applicableCategoryIds = row.applicableCategoryIds
                    ? row.applicableCategoryIds.split(',').map(id => parseInt(id.trim())).filter(id => !isNaN(id))
                    : [];

                // Create coupon
                await CouponSql.create({
                    code: row.code.toUpperCase().trim(),
                    description: row.description || '',
                    discountType: row.discountType.toLowerCase(),
                    discountValue: Number(row.discountValue),
                    minOrderValue: Number(row.minOrderValue) || 0,
                    maxDiscountAmount: row.maxDiscountAmount ? Number(row.maxDiscountAmount) : null,
                    applicableOn: row.applicableOn || 'cart',
                    applicableProductIds,
                    applicableCategoryIds,
                    usageLimit: row.usageLimit ? Number(row.usageLimit) : null,
                    usagePerUser: Number(row.usagePerUser) || 1,
                    validFrom,
                    validTo,
                    isActive: false,
                    approvalStatus: 'PENDING',
                    createdBy: req.user.id
                });

                results.success++;
            } catch (err) {
                results.failed++;
                results.errors.push(`Row ${i + 2}: ${err.message}`);
            }
        }

        fs.unlinkSync(filePath);

        // Send notification to SUPER_ADMIN if any coupons were created
        if (results.success > 0) {
            await NotificationSql.create({
                recipientRole: 'SUPER_ADMIN',
                type: 'APPROVAL_NEEDED',
                message: `${results.success} Coupon(s) Uploaded - Pending Approval`,
                metadata: {
                    entityType: 'Coupon',
                    bulkUpload: true,
                    successCount: results.success,
                    failedCount: results.failed
                }
            });
        }

        return res.status(200).json({
            outcome: true,
            message: `Bulk upload processed. Success: ${results.success}, Failed: ${results.failed}`,
            data: results
        });
    } catch (error) {
        console.error('Error bulk uploading coupons:', error);
        return res.status(500).json({
            outcome: false,
            message: 'Error bulk uploading coupons: ' + error.message
        });
    }
};

// ==================== SUPER ADMIN: GET PENDING COUPONS ====================
exports.getPendingCoupons = async (req, res) => {
    try {
        const coupons = await CouponSql.findAll({
            where: { approvalStatus: 'PENDING' },
            include: [{ model: UserSql, as: 'creator', attributes: ['id', 'first_name', 'last_name', 'email'] }],
            order: [['created_on', 'DESC']]
        });

        const formatted = coupons.map(c => {
            const plain = c.toJSON();
            if (plain.creator) {
                plain.createdBy = {
                    id: plain.creator.id,
                    _id: plain.creator.id,
                    name: `${plain.creator.first_name} ${plain.creator.last_name}`.trim(),
                    email: plain.creator.email
                };
                delete plain.creator;
            }
            return plain;
        });

        return res.status(200).json({
            outcome: true,
            data: formatted
        });
    } catch (error) {
        console.error('Error fetching pending coupons:', error);
        return res.status(500).json({
            outcome: false,
            message: 'Error fetching pending coupons: ' + error.message
        });
    }
};

// ==================== SUPER ADMIN: APPROVE COUPON ====================
exports.approveCoupon = async (req, res) => {
    try {
        const coupon = await CouponSql.findByPk(req.params.id);
        if (!coupon) {
            return res.status(404).json({
                outcome: false,
                message: 'Coupon not found'
            });
        }

        coupon.approvalStatus = 'APPROVED';
        coupon.isActive = true;
        coupon.approvedBy = req.user.id;
        coupon.approvedAt = new Date();
        await coupon.save();

        return res.status(200).json({
            outcome: true,
            message: 'Coupon approved successfully',
            data: coupon
        });
    } catch (error) {
        console.error('Error approving coupon:', error);
        return res.status(500).json({
            outcome: false,
            message: 'Error approving coupon: ' + error.message
        });
    }
};

// ==================== SUPER ADMIN: REJECT COUPON ====================
exports.rejectCoupon = async (req, res) => {
    try {
        const { reason } = req.body;
        const coupon = await CouponSql.findByPk(req.params.id);
        if (!coupon) {
            return res.status(404).json({
                outcome: false,
                message: 'Coupon not found'
            });
        }

        coupon.approvalStatus = 'REJECTED';
        coupon.isActive = false;
        coupon.rejectedBy = req.user.id;
        coupon.rejectedAt = new Date();
        coupon.rejectionReason = reason || '';
        await coupon.save();

        return res.status(200).json({
            outcome: true,
            message: 'Coupon rejected successfully',
            data: coupon
        });
    } catch (error) {
        console.error('Error rejecting coupon:', error);
        return res.status(500).json({
            outcome: false,
            message: 'Error rejecting coupon: ' + error.message
        });
    }
};

// ==================== USAGE REPORT ====================
exports.getUsageReport = async (req, res) => {
    try {
        const { couponCode, dateFrom, dateTo, userId, status } = req.query;
        const filter = {};

        if (couponCode) filter.couponCode = couponCode.toUpperCase();
        if (userId) filter.userId = userId;
        if (status) filter.status = status;
        if (dateFrom || dateTo) {
            filter.usedAt = {};
            if (dateFrom) filter.usedAt[Op.gte] = new Date(dateFrom);
            if (dateTo) filter.usedAt[Op.lte] = new Date(dateTo);
        }

        const usageLogs = await CouponUsageLogSql.findAll({
            where: filter,
            include: [{ model: UserSql, as: 'user', attributes: ['id', 'first_name', 'last_name', 'email'] }],
            order: [['created_on', 'DESC']]
        });

        const formattedLogs = usageLogs.map(log => {
            const plain = log.toJSON();
            if (plain.user) {
                plain.userId = {
                    id: plain.user.id,
                    _id: plain.user.id,
                    name: `${plain.user.first_name} ${plain.user.last_name}`.trim(),
                    email: plain.user.email
                };
                delete plain.user;
            }
            return plain;
        });

        const totalDiscountGiven = formattedLogs
            .filter(log => log.status === 'APPLIED')
            .reduce((sum, log) => sum + parseFloat(log.discountAmount || 0), 0);

        const totalRevenueGenerated = formattedLogs
            .filter(log => log.status === 'APPLIED')
            .reduce((sum, log) => sum + parseFloat(log.finalAmount || 0), 0);

        const uniqueUsers = [...new Set(formattedLogs.map(log => log.userId ? log.userId.id.toString() : ''))].filter(Boolean).length;

        return res.status(200).json({
            outcome: true,
            data: {
                totalUsageCount: formattedLogs.length,
                totalDiscountGiven,
                totalRevenueGenerated,
                uniqueUsers,
                usageDetails: formattedLogs
            }
        });
    } catch (error) {
        console.error('Error fetching usage report:', error);
        return res.status(500).json({
            outcome: false,
            message: 'Error fetching usage report: ' + error.message
        });
    }
};

// ==================== COUPON-SPECIFIC USAGE REPORT ====================
exports.getCouponUsageReport = async (req, res) => {
    try {
        const { couponCode } = req.params;

        const usageLogs = await CouponUsageLogSql.findAll({
            where: { couponCode: couponCode.toUpperCase(), status: 'APPLIED' },
            include: [{ model: UserSql, as: 'user', attributes: ['id', 'first_name', 'last_name', 'email'] }],
            order: [['created_on', 'DESC']]
        });

        const formattedLogs = usageLogs.map(log => {
            const plain = log.toJSON();
            if (plain.user) {
                plain.userId = {
                    id: plain.user.id,
                    _id: plain.user.id,
                    name: `${plain.user.first_name} ${plain.user.last_name}`.trim(),
                    email: plain.user.email
                };
                delete plain.user;
            }
            return plain;
        });

        const totalDiscountGiven = formattedLogs.reduce((sum, log) => sum + parseFloat(log.discountAmount || 0), 0);
        const totalRevenueGenerated = formattedLogs.reduce((sum, log) => sum + parseFloat(log.finalAmount || 0), 0);
        const uniqueUsers = [...new Set(formattedLogs.map(log => log.userId ? log.userId.id.toString() : ''))].filter(Boolean).length;

        return res.status(200).json({
            outcome: true,
            data: {
                couponCode,
                totalUsageCount: formattedLogs.length,
                totalDiscountGiven,
                totalRevenueGenerated,
                uniqueUsers,
                usageDetails: formattedLogs
            }
        });
    } catch (error) {
        console.error('Error fetching coupon usage report:', error);
        return res.status(500).json({
            outcome: false,
            message: 'Error fetching coupon usage report: ' + error.message
        });
    }
};

