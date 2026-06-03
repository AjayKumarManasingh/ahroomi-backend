const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const CartSql = sequelize.define('CartSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'cart_id'
    },
    guestId: {
        type: DataTypes.STRING(150),
        allowNull: true,
        field: 'guest_session_id'
    },
    totalPrice: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.00,
        field: 'total_price'
    },
    totalShipping: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.00,
        field: 'total_shipping'
    },
    totalItems: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        field: 'total_items'
    }
}, {
    tableName: 't_mst_carts',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on'
});

const CartItemSql = sequelize.define('CartItemSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'cart_item_id'
    },
    variantId: {
        type: DataTypes.STRING(100),
        allowNull: true,
        field: 'variant_sku'
    },
    weight: {
        type: DataTypes.STRING(50),
        allowNull: true,
        field: 'weight_unit'
    },
    quantity: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
        field: 'quantity'
    },
    price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        field: 'price'
    },
    mrp: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.00,
        field: 'mrp'
    },
    deliveryMethod: {
        type: DataTypes.STRING(50),
        allowNull: true,
        field: 'delivery_method'
    },
    shippingCost: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.00,
        field: 'shipping_cost'
    }
}, {
    tableName: 't_dtl_cart_items',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on'
});

module.exports = { CartSql, CartItemSql };
