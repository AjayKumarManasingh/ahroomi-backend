const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const StockSql = sequelize.define('StockSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'stock_id'
    },
    productId: {
        type: DataTypes.BIGINT,
        allowNull: false,
        field: 'product_id'
    },
    sku: {
        type: DataTypes.STRING(100),
        allowNull: false,
        field: 'sku'
    },
    size: {
        type: DataTypes.STRING(50),
        allowNull: false,
        field: 'size'
    },
    availableStock: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        field: 'available_stock'
    },
    reservedStock: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        field: 'reserved_stock'
    },
    lowStockThreshold: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 10,
        field: 'low_stock_threshold'
    },
    stockStatus: {
        type: DataTypes.ENUM('IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK'),
        defaultValue: 'IN_STOCK',
        field: 'stock_status'
    },
    lastUpdatedBy: {
        type: DataTypes.BIGINT,
        allowNull: false,
        field: 'last_updated_by'
    }
}, {
    tableName: 't_mst_stocks',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on',
    indexes: [
        {
            unique: true,
            fields: ['sku', 'size']
        }
    ]
});

module.exports = StockSql;
