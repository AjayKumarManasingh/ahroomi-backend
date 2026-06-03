const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const CouponSql = sequelize.define('CouponSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'coupon_id'
    },
    code: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true,
        field: 'coupon_code'
    },
    description: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'description'
    },
    discountType: {
        type: DataTypes.ENUM('percentage', 'flat'),
        allowNull: false,
        field: 'discount_type'
    },
    discountValue: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        field: 'discount_value'
    },
    minOrderValue: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.00,
        field: 'min_order_value'
    },
    maxDiscountAmount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true,
        field: 'max_discount_amount'
    },
    applicableOn: {
        type: DataTypes.ENUM('cart', 'product', 'category'),
        defaultValue: 'cart',
        field: 'applicable_on'
    },
    applicableProductIds: {
        type: DataTypes.ARRAY(DataTypes.BIGINT),
        defaultValue: [],
        field: 'applicable_product_ids'
    },
    applicableCategoryIds: {
        type: DataTypes.ARRAY(DataTypes.BIGINT),
        defaultValue: [],
        field: 'applicable_category_ids'
    },
    usageLimit: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'usage_limit'
    },
    usagePerUser: {
        type: DataTypes.INTEGER,
        defaultValue: 1,
        field: 'usage_per_user'
    },
    currentUsageCount: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        field: 'current_usage_count'
    },
    validFrom: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'valid_from'
    },
    validTo: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'valid_to'
    },
    isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        field: 'is_active'
    },
    approvalStatus: {
        type: DataTypes.ENUM('PENDING', 'APPROVED', 'REJECTED'),
        defaultValue: 'PENDING',
        field: 'approval_status'
    },
    approvedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'approved_at'
    },
    rejectedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'rejected_at'
    },
    rejectionReason: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'rejection_reason'
    },
    createdBy: {
        type: DataTypes.BIGINT,
        allowNull: true,
        field: 'created_by'
    },
    approvedBy: {
        type: DataTypes.BIGINT,
        allowNull: true,
        field: 'approved_by'
    },
    rejectedBy: {
        type: DataTypes.BIGINT,
        allowNull: true,
        field: 'rejected_by'
    }
}, {
    tableName: 't_mst_coupons',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on'
});

module.exports = CouponSql;
