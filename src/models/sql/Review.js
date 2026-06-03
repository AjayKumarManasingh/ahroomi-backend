const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/sequelize');

const ReviewSql = sequelize.define('ReviewSql', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        field: 'review_id'
    },
    rating: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: {
            min: 1,
            max: 5
        },
        field: 'rating'
    },
    reviewText: {
        type: DataTypes.TEXT,
        allowNull: false,
        field: 'review_text'
    },
    images: {
        type: DataTypes.ARRAY(DataTypes.STRING),
        defaultValue: [],
        field: 'images'
    },
    status: {
        type: DataTypes.ENUM('PENDING', 'APPROVED', 'REJECTED'),
        defaultValue: 'PENDING',
        field: 'status'
    },
    isVerifiedPurchase: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        field: 'is_verified_purchase'
    }
}, {
    tableName: 't_dtl_reviews',
    timestamps: true,
    createdAt: 'created_on',
    updatedAt: 'updated_on',
    indexes: [
        {
            fields: ['status']
        }
    ]
});

module.exports = ReviewSql;
