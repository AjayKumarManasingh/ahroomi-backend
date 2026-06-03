const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const OrderSql = sequelize.define('OrderSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'order_id'
    },
    user_id: {
        type: DataTypes.BIGINT,
        allowNull: false,
        field: 'user_id'
    },
    address_id: {
        type: DataTypes.BIGINT,
        allowNull: true,
        field: 'address_id'
    },
    order_number: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true,
        field: 'order_number'
    },
    total_amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        field: 'total_amount'
    },
    payment_status: {
        type: DataTypes.STRING(20),
        defaultValue: 'pending',
        field: 'payment_status'
    },
    order_status: {
        type: DataTypes.STRING(20),
        defaultValue: 'created',
        field: 'order_status'
    },
    placed_on: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
        field: 'placed_on'
    },
    confirmed_on: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'confirmed_on'
    },
    shipped_on: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'shipped_on'
    },
    delivered_on: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'delivered_on'
    },
    cancelled_on: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'cancelled_on'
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
    tableName: 't_mst_orders',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on'
});

module.exports = OrderSql;
