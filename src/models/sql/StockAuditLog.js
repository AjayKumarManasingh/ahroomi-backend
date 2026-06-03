const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const StockAuditLogSql = sequelize.define('StockAuditLogSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'stock_audit_log_id'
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
    action: {
        type: DataTypes.ENUM('ADD', 'UPDATE', 'REDUCE', 'RESERVE', 'RELEASE', 'BULK_UPLOAD'),
        allowNull: false,
        field: 'action'
    },
    previousStock: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'previous_stock'
    },
    newStock: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'new_stock'
    },
    changeAmount: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'change_amount'
    },
    reason: {
        type: DataTypes.TEXT,
        defaultValue: '',
        field: 'reason'
    },
    performedBy: {
        type: DataTypes.BIGINT,
        allowNull: false,
        field: 'performed_by'
    },
    orderId: {
        type: DataTypes.BIGINT,
        allowNull: true,
        field: 'order_id'
    }
}, {
    tableName: 't_dtl_stock_audit_logs',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on',
    indexes: [
        {
            fields: ['product_id']
        },
        {
            fields: ['sku']
        }
    ]
});

module.exports = StockAuditLogSql;
