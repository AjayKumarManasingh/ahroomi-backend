const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const PaymentSql = sequelize.define('PaymentSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'payment_id'
    },
    order_id: {
        type: DataTypes.BIGINT,
        allowNull: false,
        field: 'order_id'
    },
    payment_gateway: {
        type: DataTypes.STRING(50),
        allowNull: false,
        field: 'payment_gateway'
    },
    transaction_id: {
        type: DataTypes.STRING(100),
        unique: true,
        allowNull: true,
        field: 'transaction_id'
    },
    payment_amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        field: 'payment_amount'
    },
    currency: {
        type: DataTypes.STRING(10),
        defaultValue: 'INR',
        field: 'currency'
    },
    payment_mode: {
        type: DataTypes.STRING(50),
        allowNull: true,
        field: 'payment_mode'
    },
    payment_status: {
        type: DataTypes.STRING(20),
        defaultValue: 'initiated',
        field: 'payment_status'
    },
    paid_on: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'paid_on'
    },
    refund_on: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'refund_on'
    },
    refund_amount: {
        type: DataTypes.DECIMAL(12, 2),
        defaultValue: 0,
        field: 'refund_amount'
    },
    ip_address: {
        type: DataTypes.STRING(50),
        allowNull: true,
        field: 'ip_address'
    },
    created_by: {
        type: DataTypes.BIGINT,
        allowNull: true,
        field: 'created_by'
    },
    updated_by: {
        type: DataTypes.BIGINT,
        allowNull: true,
        field: 'updated_by'
    },
    is_active: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        field: 'is_active'
    }
}, {
    tableName: 't_mst_payments',

    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on'
});

module.exports = PaymentSql;
