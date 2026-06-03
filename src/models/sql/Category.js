const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const CategorySql = sequelize.define('CategorySql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'category_id'
    },
    categoryName: {
        type: DataTypes.STRING(150),
        allowNull: false,
        field: 'category_name'
    },
    slug: {
        type: DataTypes.STRING(150),
        allowNull: false,
        unique: true,
        field: 'slug'
    },
    shortDesc: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'short_desc'
    },
    longDesc: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'long_desc'
    },
    thumbnail: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: 'thumbnail_url'
    },
    thumbnailAlt: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: 'thumbnail_alt'
    },
    thumbnailTitle: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: 'thumbnail_title'
    },
    banner: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: 'banner_url'
    },
    bannerAlt: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: 'banner_alt'
    },
    bannerTitle: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: 'banner_title'
    },
    isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        field: 'is_active'
    },
    isFeatured: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        field: 'is_featured'
    },
    isPopular: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        field: 'is_popular'
    },
    seo: {
        type: DataTypes.JSONB,
        allowNull: true,
        defaultValue: {},
        field: 'seo_metadata'
    }
}, {
    tableName: 't_mst_categories',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on'
});

module.exports = CategorySql;
