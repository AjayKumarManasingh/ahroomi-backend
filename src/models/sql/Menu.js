const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const MenuSql = sequelize.define('MenuSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'menu_id'
    },
    name: {
        type: DataTypes.STRING(100),
        allowNull: false,
        field: 'menu_name',
        validate: {
            len: [1, 100]
        }
    },
    link: {
        type: DataTypes.STRING(200),
        allowNull: false,
        field: 'menu_link',
        validate: {
            len: [1, 200]
        }
    },
    icon: {
        type: DataTypes.STRING(50),
        allowNull: true,
        field: 'icon_class',
        validate: {
            len: [0, 50]
        }
    },
    parentId: {
        type: DataTypes.BIGINT,
        allowNull: true,
        field: 'parent_id',
        references: {
            model: 't_mst_menus',
            key: 'menu_id'
        }
    },
    order: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        field: 'display_order',
        validate: {
            min: 0
        }
    },
    isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        field: 'is_active'
    },
    roles: {
        type: DataTypes.ARRAY(DataTypes.STRING),
        allowNull: false,
        field: 'roles'
    }
}, {
    tableName: 't_mst_menus',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on'
});

module.exports = MenuSql;
