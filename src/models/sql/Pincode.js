const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const PincodeSql = sequelize.define('PincodeSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'pincode_id'
    },
    code: {
        type: DataTypes.STRING(20),
        allowNull: false,
        unique: true,
        field: 'pincode_code'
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
    isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        field: 'is_active'
    }
}, {
    tableName: 't_mst_pincodes',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on'
});

module.exports = PincodeSql;
