const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const ReturnRequestSql = sequelize.define('ReturnRequestSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'return_request_id'
    },
    order_id: {
        type: DataTypes.BIGINT,
        allowNull: false,
        field: 'order_id'
    },
    user_id: {
        type: DataTypes.BIGINT,
        allowNull: false,
        field: 'user_id'
    },
    reason: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'reason'
    },
    comments: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'comments'
    },
    status: {
        type: DataTypes.STRING(20),
        defaultValue: 'pending', // pending, under_review, approved, rejected, pickup_scheduled, refund_processed
        field: 'status'
    },
    admin_notes: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'admin_notes'
    }
}, {
    tableName: 't_mst_return_requests',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on'
});

module.exports = ReturnRequestSql;
