const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const UserSql = sequelize.define('UserSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'user_id'
    },
    user_code: {
        type: DataTypes.STRING(20),
        allowNull: false,
        unique: true,
        field: 'user_code'
    },
    first_name: {
        type: DataTypes.STRING(150),
        allowNull: false,
        field: 'first_name'
    },
    middle_name: {
        type: DataTypes.STRING(150),
        allowNull: true,
        field: 'middle_name'
    },
    last_name: {
        type: DataTypes.STRING(150),
        allowNull: false,
        field: 'last_name'
    },
    email: {
        type: DataTypes.STRING(150),
        allowNull: false,
        unique: true,
        field: 'email'
    },
    phone: {
        type: DataTypes.STRING(10),
        allowNull: false,
        unique: true,
        field: 'phone'
    },
    password: {
        type: DataTypes.TEXT,
        allowNull: false,
        field: 'password_hash'
    },
    profile_image: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'profile_image'
    },
    role: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'user',
        field: 'role',
        validate: {
            isIn: [['user', 'USER', 'CUSTOMER', 'CMS', 'ADMIN', 'SUPER_ADMIN']]
        }
    },
    is_email_verified: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        field: 'is_email_verified'
    },
    is_phone_verified: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        field: 'is_phone_verified'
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
    },
    gender: {
        type: DataTypes.STRING(10),
        allowNull: true,
        field: 'gender',
        validate: {
            isIn: [['Male', 'Female', 'Other']]
        }

    }
}, {
    tableName: 't_mst_users',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on'
});

module.exports = UserSql;
