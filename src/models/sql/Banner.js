const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const BannerSql = sequelize.define('BannerSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'banner_id'
    },
    title: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'title'
    },
    desktopImage: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'desktop_image_url'
    },
    mobileImage: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'mobile_image_url'
    },
    imageAltText: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'image_alt_text'
    },
    displayPage: {
        type: DataTypes.STRING(100),
        allowNull: false,
        field: 'display_page'
    },
    position: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'position'
    },
    isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        field: 'is_active'
    },
    startDate: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'start_date'
    },
    endDate: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'end_date'
    },
    metaTitle: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: 'meta_title'
    },
    metaDescription: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'meta_description'
    },
    metaKeywords: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: 'meta_keywords'
    },
    canonicalUrl: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: 'canonical_url'
    }
}, {
    tableName: 't_mst_banners',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on'
});

module.exports = BannerSql;
