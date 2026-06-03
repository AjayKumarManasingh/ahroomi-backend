const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const CouponUsageLogSql = sequelize.define('CouponUsageLogSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'coupon_usage_log_id'
    },
    couponCode: {
        type: DataTypes.STRING(50),
        allowNull: false,
        field: 'coupon_code'
    },
    couponId: {
        type: DataTypes.BIGINT,
        allowNull: false,
        field: 'coupon_id'
    },
    userId: {
        type: DataTypes.BIGINT,
        allowNull: false,
        field: 'user_id'
    },
    orderId: {
        type: DataTypes.BIGINT,
        allowNull: true,
        field: 'order_id'
    },
    orderAmount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        field: 'order_amount'
    },
    discountAmount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        field: 'discount_amount'
    },
    finalAmount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        field: 'final_amount'
    },
    status: {
        type: DataTypes.ENUM('APPLIED', 'FAILED'),
        allowNull: false,
        defaultValue: 'APPLIED',
        field: 'status'
    },
    failureReason: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'failure_reason'
    },
    usedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
        field: 'used_at'
    }
}, {
    tableName: 't_dtl_coupon_usage_logs',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on',
    indexes: [
        {
            fields: ['coupon_code']
        },
        {
            fields: ['user_id']
        }
    ]
});

module.exports = CouponUsageLogSql;
