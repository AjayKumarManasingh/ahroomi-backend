const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const ProductImageSql = sequelize.define('ProductImageSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'image_id'
    },
    thumbnail: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: 'thumbnail_url'
    },
    longImage: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: 'long_image_url'
    },
    alt: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: 'alt_text'
    },
    title: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: 'image_title'
    }
}, {
    tableName: 't_dtl_product_images',
    timestamps: false
});

module.exports = ProductImageSql;
