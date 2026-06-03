const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const StockAlertSql = sequelize.define('StockAlertSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'stock_alert_id'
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
    currentStock: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'current_stock'
    },
    threshold: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'threshold'
    },
    alertType: {
        type: DataTypes.ENUM('LOW_STOCK', 'OUT_OF_STOCK'),
        allowNull: false,
        field: 'alert_type'
    },
    notifiedTo: {
        type: DataTypes.ARRAY(DataTypes.BIGINT),
        defaultValue: [],
        field: 'notified_to'
    },
    status: {
        type: DataTypes.ENUM('SENT', 'ACKNOWLEDGED'),
        defaultValue: 'SENT',
        field: 'status'
    }
}, {
    tableName: 't_dtl_stock_alerts',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on',
    indexes: [
        {
            fields: ['product_id']
        },
        {
            fields: ['status']
        }
    ]
});

module.exports = StockAlertSql;
