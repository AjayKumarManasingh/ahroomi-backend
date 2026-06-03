const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const UserAddressSql = sequelize.define('UserAddressSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'address_id'
    },
    user_id: {
        type: DataTypes.BIGINT,
        allowNull: false,
        field: 'user_id'
    },
    full_name: {
        type: DataTypes.STRING(100),
        allowNull: false,
        field: 'full_name'
    },
    phone: {
        type: DataTypes.STRING(20),
        allowNull: false,
        field: 'phone'
    },
    alt_phone: {
        type: DataTypes.STRING(20),
        allowNull: true,
        field: 'alt_phone'
    },
    address: {
        type: DataTypes.TEXT,
        allowNull: false,
        field: 'address'
    },
    landmark: {
        type: DataTypes.STRING(150),
        allowNull: true,
        field: 'landmark'
    },
    locality: {
        type: DataTypes.STRING(100),
        allowNull: true,
        field: 'locality'
    },
    city: {
        type: DataTypes.STRING(100),
        allowNull: false,
        field: 'city'
    },
    state: {
        type: DataTypes.STRING(100),
        allowNull: false,
        field: 'state'
    },
    pincode: {
        type: DataTypes.STRING(10),
        allowNull: false,
        field: 'pincode'
    },
    country: {
        type: DataTypes.STRING(100),
        defaultValue: 'India',
        field: 'country'
    },
    type: {
        type: DataTypes.STRING(10),
        allowNull: true,
        field: 'address_type',
        validate: {
            isIn: [['home', 'office', 'other']]
        }
    },
    is_default: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        field: 'is_default'
    },
    geo_lat: {
        type: DataTypes.DECIMAL(10, 6),
        allowNull: true,
        field: 'geo_lat'
    },
    geo_long: {
        type: DataTypes.DECIMAL(10, 6),
        allowNull: true,
        field: 'geo_long'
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
    tableName: 't_user_addresses',

    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on'
});

module.exports = UserAddressSql;
