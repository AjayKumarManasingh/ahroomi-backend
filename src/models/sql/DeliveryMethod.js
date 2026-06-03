const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const DeliveryMethodSql = sequelize.define('DeliveryMethodSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true
    },
    name: {
        type: DataTypes.STRING(50),
        allowNull: false
    },
    code: {
        type: DataTypes.STRING(20),
        allowNull: false,
        unique: true
    },
    type: {
        type: DataTypes.STRING(20),
        allowNull: false // STANDARD / EXPRESS
    },
    base_price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0
    },
    free_order_min: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true
    },
    delivery_days: {
        type: DataTypes.STRING(20),
        allowNull: false
    },
    is_active: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    }
}, {
    tableName: 't_delivery_methods',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on'
});

module.exports = DeliveryMethodSql;
