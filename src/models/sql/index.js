const OrderSql = require('./Order');
const UserSql = require('./User');
const PaymentSql = require('./Payment');
const PaymentLogSql = require('./PaymentLog');
const UserAddressSql = require('./UserAddress');
const DeliveryMethodSql = require('./DeliveryMethod');
const OtpSql = require('./Otp');
const ReturnRequestSql = require('./ReturnRequest');
const MenuSql = require('./Menu');

// Newly Added SQL Models
const CategorySql = require('./Category');
const ProductSql = require('./Product');
const ProductVariantSql = require('./ProductVariant');
const ProductImageSql = require('./ProductImage');
const { CartSql, CartItemSql } = require('./Cart');
const BannerSql = require('./Banner');
const CmsSql = require('./CMS');
const CouponSql = require('./Coupon');
const HsnSql = require('./HSN');
const StockSql = require('./Stock');
const ReviewSql = require('./Review');
const PincodeSql = require('./Pincode');
const NotificationSql = require('./Notification');
const WishlistSql = require('./Wishlist');
const CouponUsageLogSql = require('./CouponUsageLog');
const StockAlertSql = require('./StockAlert');
const StockAuditLogSql = require('./StockAuditLog');

// --- DEFINE ASSOCIATIONS ---

// Order <=> ReturnRequest
OrderSql.hasMany(ReturnRequestSql, { foreignKey: 'order_id' });
ReturnRequestSql.belongsTo(OrderSql, { foreignKey: 'order_id' });

// Menu Hierarchical (Submenus)
MenuSql.hasMany(MenuSql, { foreignKey: 'parentId', as: 'subMenus', onDelete: 'CASCADE' });
MenuSql.belongsTo(MenuSql, { foreignKey: 'parentId', as: 'parentMenu' });

// Category <=> Product
CategorySql.hasMany(ProductSql, { foreignKey: 'categoryId', as: 'products' });
ProductSql.belongsTo(CategorySql, { foreignKey: 'categoryId', as: 'category' });

// Category <=> HSN
CategorySql.hasMany(HsnSql, { foreignKey: 'categoryId', as: 'hsnCodes' });
HsnSql.belongsTo(CategorySql, { foreignKey: 'categoryId', as: 'category' });

// Product <=> HSN
ProductSql.belongsTo(HsnSql, { foreignKey: 'hsnCodeId', as: 'hsnCode' });
HsnSql.hasMany(ProductSql, { foreignKey: 'hsnCodeId', as: 'products' });

// Product <=> Variants
ProductSql.hasMany(ProductVariantSql, { foreignKey: 'product_id', as: 'variants', onDelete: 'CASCADE' });
ProductVariantSql.belongsTo(ProductSql, { foreignKey: 'product_id', as: 'product' });

// Product <=> Images
ProductSql.hasMany(ProductImageSql, { foreignKey: 'product_id', as: 'images', onDelete: 'CASCADE' });
ProductImageSql.belongsTo(ProductSql, { foreignKey: 'product_id', as: 'product' });

// Product <=> Review
ProductSql.hasMany(ReviewSql, { foreignKey: 'product_id', as: 'reviews', onDelete: 'CASCADE' });
ReviewSql.belongsTo(ProductSql, { foreignKey: 'product_id', as: 'product' });

// User <=> Review
UserSql.hasMany(ReviewSql, { foreignKey: 'user_id', as: 'reviews', onDelete: 'CASCADE' });
ReviewSql.belongsTo(UserSql, { foreignKey: 'user_id', as: 'user' });

// User <=> Cart
UserSql.hasOne(CartSql, { foreignKey: 'user_id', as: 'cart', onDelete: 'CASCADE' });
CartSql.belongsTo(UserSql, { foreignKey: 'user_id', as: 'user' });

// Cart <=> CartItems
CartSql.hasMany(CartItemSql, { foreignKey: 'cart_id', as: 'items', onDelete: 'CASCADE' });
CartItemSql.belongsTo(CartSql, { foreignKey: 'cart_id', as: 'cart' });

// CartItem <=> Product
ProductSql.hasMany(CartItemSql, { foreignKey: 'product_id' });
CartItemSql.belongsTo(ProductSql, { foreignKey: 'product_id', as: 'product' });

// User <=> Notification
UserSql.hasMany(NotificationSql, { foreignKey: 'recipient_user_id', as: 'notifications', onDelete: 'CASCADE' });
NotificationSql.belongsTo(UserSql, { foreignKey: 'recipient_user_id', as: 'recipient' });

// User <=> Wishlist
UserSql.hasMany(WishlistSql, { foreignKey: 'user_id', as: 'wishlistItems', onDelete: 'CASCADE' });
WishlistSql.belongsTo(UserSql, { foreignKey: 'user_id', as: 'user' });

// Product <=> Wishlist
ProductSql.hasMany(WishlistSql, { foreignKey: 'product_id' });
WishlistSql.belongsTo(ProductSql, { foreignKey: 'product_id', as: 'product' });

// Coupon <=> CouponUsageLog
CouponSql.hasMany(CouponUsageLogSql, { foreignKey: 'couponId', as: 'usageLogs', onDelete: 'CASCADE' });
CouponUsageLogSql.belongsTo(CouponSql, { foreignKey: 'couponId', as: 'coupon' });

// User <=> Coupon
UserSql.hasMany(CouponSql, { foreignKey: 'created_by', as: 'createdCoupons' });
CouponSql.belongsTo(UserSql, { foreignKey: 'created_by', as: 'creator' });
UserSql.hasMany(CouponSql, { foreignKey: 'approved_by', as: 'approvedCoupons' });
CouponSql.belongsTo(UserSql, { foreignKey: 'approved_by', as: 'approver' });
UserSql.hasMany(CouponSql, { foreignKey: 'rejected_by', as: 'rejectedCoupons' });
CouponSql.belongsTo(UserSql, { foreignKey: 'rejected_by', as: 'rejector' });

// User <=> CouponUsageLog
UserSql.hasMany(CouponUsageLogSql, { foreignKey: 'userId', as: 'couponUsages', onDelete: 'CASCADE' });
CouponUsageLogSql.belongsTo(UserSql, { foreignKey: 'userId', as: 'user' });

// Product <=> Stock
ProductSql.hasMany(StockSql, { foreignKey: 'productId', as: 'stocks', onDelete: 'CASCADE' });
StockSql.belongsTo(ProductSql, { foreignKey: 'productId', as: 'product' });

// User <=> Stock
UserSql.hasMany(StockSql, { foreignKey: 'lastUpdatedBy', as: 'updatedStocks' });
StockSql.belongsTo(UserSql, { foreignKey: 'lastUpdatedBy', as: 'lastUpdatedByUser' });

// Product <=> StockAlert
ProductSql.hasMany(StockAlertSql, { foreignKey: 'productId', as: 'stockAlerts', onDelete: 'CASCADE' });
StockAlertSql.belongsTo(ProductSql, { foreignKey: 'productId', as: 'product' });

// Product <=> StockAuditLog
ProductSql.hasMany(StockAuditLogSql, { foreignKey: 'productId', as: 'stockAuditLogs', onDelete: 'CASCADE' });
StockAuditLogSql.belongsTo(ProductSql, { foreignKey: 'productId', as: 'product' });

// User <=> StockAuditLog
UserSql.hasMany(StockAuditLogSql, { foreignKey: 'performedBy', as: 'stockAudits', onDelete: 'CASCADE' });
StockAuditLogSql.belongsTo(UserSql, { foreignKey: 'performedBy', as: 'performer' });

module.exports = {
    OrderSql,
    UserSql,
    PaymentSql,
    PaymentLogSql,
    UserAddressSql,
    DeliveryMethodSql,
    OtpSql,
    ReturnRequestSql,
    MenuSql,
    CategorySql,
    ProductSql,
    ProductVariantSql,
    ProductImageSql,
    CartSql,
    CartItemSql,
    BannerSql,
    CmsSql,
    CouponSql,
    HsnSql,
    StockSql,
    ReviewSql,
    PincodeSql,
    NotificationSql,
    WishlistSql,
    CouponUsageLogSql,
    StockAlertSql,
    StockAuditLogSql
};
