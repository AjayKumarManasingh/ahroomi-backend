const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const PaymentLogSql = sequelize.define('PaymentLogSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'log_id'
    },
    payment_id: {
        type: DataTypes.BIGINT,
        allowNull: true,
        field: 'payment_id'
    },
    order_id: {
        type: DataTypes.BIGINT,
        allowNull: true,
        field: 'order_id'
    },


    event_type: {
        type: DataTypes.STRING(50),
        allowNull: false,
        field: 'event_type'
    },
    status: {
        type: DataTypes.STRING(30),
        allowNull: false,
        field: 'status'
    },
    raw_response: {
        type: DataTypes.JSONB,
        allowNull: true,
        field: 'raw_response'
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
    tableName: 't_payment_logs',

    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on'
});

module.exports = PaymentLogSql;
