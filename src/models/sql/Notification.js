const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const NotificationSql = sequelize.define('NotificationSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'notification_id'
    },
    recipientRole: {
        type: DataTypes.ENUM('SUPER_ADMIN', 'ADMIN'),
        allowNull: true,
        field: 'recipient_role'
    },
    type: {
        type: DataTypes.ENUM('LOW_STOCK', 'APPROVAL_NEEDED', 'STATUS_CHANGE', 'BULK_UPLOAD'),
        allowNull: false,
        field: 'notification_type'
    },
    message: {
        type: DataTypes.TEXT,
        allowNull: false,
        field: 'message'
    },
    read: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        field: 'read_status'
    },
    metadata: {
        type: DataTypes.JSONB,
        allowNull: true,
        field: 'metadata'
    }
}, {
    tableName: 't_mst_notifications',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on'
});

module.exports = NotificationSql;
