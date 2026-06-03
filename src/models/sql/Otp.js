const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const OtpSql = sequelize.define('OtpSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'otp_id'
    },
    user_id: {
        type: DataTypes.BIGINT,
        allowNull: true,
        field: 'user_id'
    },
    otp_code: {
        type: DataTypes.STRING(10),
        allowNull: false,
        field: 'otp_code'
    },
    otp_type: {
        type: DataTypes.STRING(20),
        allowNull: false,
        field: 'otp_type'
    },
    channel: {
        type: DataTypes.STRING(20),
        allowNull: true,
        field: 'channel',
        validate: {
            isIn: [['sms', 'email', 'whatsapp']]
        }

    },
    is_used: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        field: 'is_used'
    },
    expires_on: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'expires_on'
    },
    is_latest: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        field: 'is_latest'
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
    tableName: 't_user_otps',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on'
});

module.exports = OtpSql;
