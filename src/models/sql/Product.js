const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const ProductSql = sequelize.define('ProductSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'product_id'
    },
    productName: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'product_name'
    },
    productSlug: {
        type: DataTypes.STRING(255),
        allowNull: false,
        unique: true,
        field: 'product_slug'
    },
    oldSlugs: {
        type: DataTypes.ARRAY(DataTypes.STRING),
        defaultValue: [],
        field: 'old_slugs'
    },
    tags: {
        type: DataTypes.ARRAY(DataTypes.STRING),
        defaultValue: [],
        field: 'tags'
    },
    shortDescription: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'short_description'
    },
    longDescription: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'long_description'
    },
    sku: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true,
        field: 'sku'
    },
    status: {
        type: DataTypes.ENUM('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED'),
        defaultValue: 'PENDING_APPROVAL',
        field: 'status'
    },
    rejectionReason: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'rejection_reason'
    },
    gstRate: {
        type: DataTypes.DECIMAL(5, 2),
        defaultValue: 18.00,
        field: 'gst_rate'
    },
    isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        field: 'is_active'
    },
    isFeatured: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        field: 'is_featured'
    },
    totalSold: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        field: 'total_sold'
    },
    basePriceMrp: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true,
        field: 'base_price_mrp'
    },
    basePriceSelling: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true,
        field: 'base_price_selling'
    },
    seo: {
        type: DataTypes.JSONB,
        allowNull: true,
        defaultValue: {},
        field: 'seo_metadata'
    },
    categoryId: {
        type: DataTypes.BIGINT,
        allowNull: false,
        field: 'category_id'
    },
    hsnCodeId: {
        type: DataTypes.BIGINT,
        allowNull: true,
        field: 'hsn_code_id'
    }
}, {
    tableName: 't_mst_products',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on'
});

module.exports = ProductSql;
