const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const HsnSql = sequelize.define('HsnSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'hsn_id'
    },
    hsnCode: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true,
        field: 'hsn_code'
    },
    gstPercentage: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: false,
        field: 'gst_percentage'
    },
    cgstPercentage: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: false,
        field: 'cgst_percentage'
    },
    sgstPercentage: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: false,
        field: 'sgst_percentage'
    },
    igstPercentage: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: false,
        field: 'igst_percentage'
    },
    isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        field: 'is_active'
    },
    categoryId: {
        type: DataTypes.BIGINT,
        allowNull: false,
        field: 'category_id'
    }
}, {
    tableName: 't_mst_hsn_codes',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on'
});

module.exports = HsnSql;
