const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const WishlistSql = sequelize.define('WishlistSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'wishlist_id'
    }
}, {
    tableName: 't_dtl_wishlists',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on'
});

module.exports = WishlistSql;
