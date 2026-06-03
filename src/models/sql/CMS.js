const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const CmsSql = sequelize.define('CmsSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'cms_id'
    },
    title: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'page_title'
    },
    slug: {
        type: DataTypes.STRING(255),
        allowNull: false,
        unique: true,
        field: 'slug'
    },
    type: {
        type: DataTypes.ENUM('STATIC_PAGE', 'COMPONENT_SECTION'),
        defaultValue: 'STATIC_PAGE',
        field: 'content_type'
    },
    content: {
        type: DataTypes.JSONB,
        allowNull: true,
        field: 'page_content'
    },
    seo: {
        type: DataTypes.JSONB,
        allowNull: true,
        defaultValue: {},
        field: 'seo_metadata'
    },
    isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        field: 'is_active'
    }
}, {
    tableName: 't_mst_cms_pages',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on'
});

module.exports = CmsSql;
