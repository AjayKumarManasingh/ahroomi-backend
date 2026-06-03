const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const ProductVariantSql = sequelize.define('ProductVariantSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'variant_id'
    },
    size: {
        type: DataTypes.STRING(50),
        allowNull: false,
        field: 'size'
    },
    sku: {
        type: DataTypes.STRING(100),
        allowNull: true,
        field: 'variant_sku'
    },
    quantity: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        field: 'quantity'
    },
    lowStockThreshold: {
        type: DataTypes.INTEGER,
        defaultValue: 10,
        field: 'low_stock_threshold'
    },
    mrp: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.00,
        field: 'mrp'
    },
    sellingPrice: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.00,
        field: 'selling_price'
    },
    costPrice: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.00,
        field: 'cost_price'
    },
    discountType: {
        type: DataTypes.ENUM('none', 'percentage', 'flat'),
        defaultValue: 'none',
        field: 'discount_type'
    },
    discountValue: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.00,
        field: 'discount_value'
    },
    finalPrice: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.00,
        field: 'final_price'
    },
    isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        field: 'is_active'
    }
}, {
    tableName: 't_dtl_product_variants',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on'
});

module.exports = ProductVariantSql;
