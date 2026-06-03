const { ProductVariantSql, ProductSql } = require('../models/sql');

function formatPrice(variant) {
  if (!variant) return null;
  const v = variant.toJSON();
  const p = v.product || {};
  
  // Format variants list to include _id for backward compatibility
  const formattedVariants = (p.variants || []).map(varItem => ({
    ...varItem,
    _id: varItem.id
  }));

  return {
    _id: v.id,
    id: v.id,
    product: {
      _id: p.id,
      id: p.id,
      productName: p.productName,
      variants: formattedVariants
    },
    productName: p.productName,
    variantId: String(v.id),
    variantSize: v.size,
    variantQuantity: v.quantity,
    mrp: v.mrp,
    sellingPrice: v.sellingPrice,
    costPrice: v.costPrice,
    discountType: v.discountType,
    discountValue: v.discountValue,
    finalPrice: v.finalPrice,
    isActive: v.isActive,
    createdAt: v.created_on || v.createdAt,
    updatedAt: v.updated_on || v.updatedAt
  };
}

const priceService = {
  // Create or update a price entry
  createPrice: async (priceData) => {
    try {
      const { product, variantId, mrp, sellingPrice, costPrice, discountType, discountValue, finalPrice, isActive } = priceData;
      let variant;
      
      if (variantId) {
        variant = await ProductVariantSql.findOne({
          where: { id: variantId, product_id: product }
        });
      }
      
      if (!variant) {
        variant = await ProductVariantSql.create({
          product_id: product,
          mrp,
          sellingPrice,
          costPrice,
          discountType,
          discountValue,
          finalPrice,
          isActive,
          size: priceData.size || 'Default'
        });
      } else {
        await variant.update({
          mrp,
          sellingPrice,
          costPrice,
          discountType,
          discountValue,
          finalPrice,
          isActive
        });
      }

      const populated = await ProductVariantSql.findByPk(variant.id, {
        include: [{
          model: ProductSql,
          as: 'product',
          attributes: ['id', 'productName'],
          include: [{
            model: ProductVariantSql,
            as: 'variants',
            attributes: ['id', 'size', 'quantity']
          }]
        }]
      });
      return formatPrice(populated);
    } catch (error) {
      throw new Error(`Error creating price: ${error.message}`);
    }
  },

  // Get all prices with optional filters
  getAllPrices: async (filters = {}, options = {}) => {
    try {
      const { page = 1, limit = 10, search = '' } = options;
      const { Op } = require('sequelize');
      
      const where = {};
      if (filters.product) where.product_id = filters.product;
      if (filters.variant) where.id = filters.variant;
      
      if (search) {
        where[Op.or] = [
          { size: { [Op.iLike]: `%${search}%` } },
          { sku: { [Op.iLike]: `%${search}%` } }
        ];
      }

      const { count, rows } = await ProductVariantSql.findAndCountAll({
        where,
        include: [{
          model: ProductSql,
          as: 'product',
          attributes: ['id', 'productName'],
          include: [{
            model: ProductVariantSql,
            as: 'variants',
            attributes: ['id', 'size', 'quantity']
          }]
        }],
        order: [['created_on', 'DESC']],
        offset: (page - 1) * limit,
        limit: limit
      });

      const prices = rows.map(formatPrice);

      return {
        prices,
        totalPages: Math.ceil(count / limit),
        currentPage: page,
        total: count
      };
    } catch (error) {
      throw new Error(`Error fetching prices: ${error.message}`);
    }
  },

  // Get price by ID
  getPriceById: async (id) => {
    try {
      const variant = await ProductVariantSql.findByPk(id, {
        include: [{
          model: ProductSql,
          as: 'product',
          attributes: ['id', 'productName'],
          include: [{
            model: ProductVariantSql,
            as: 'variants',
            attributes: ['id', 'size', 'quantity']
          }]
        }]
      });
      
      if (!variant) {
        throw new Error('Price not found');
      }
      
      return formatPrice(variant);
    } catch (error) {
      throw new Error(`Error fetching price: ${error.message}`);
    }
  },

  // Update price by ID
  updatePrice: async (id, updateData) => {
    try {
      const variant = await ProductVariantSql.findByPk(id);
      
      if (!variant) {
        throw new Error('Price not found');
      }
      
      await variant.update({
        mrp: updateData.mrp,
        sellingPrice: updateData.sellingPrice,
        costPrice: updateData.costPrice,
        discountType: updateData.discountType,
        discountValue: updateData.discountValue,
        finalPrice: updateData.finalPrice,
        isActive: updateData.isActive
      });

      const populated = await ProductVariantSql.findByPk(id, {
        include: [{
          model: ProductSql,
          as: 'product',
          attributes: ['id', 'productName'],
          include: [{
            model: ProductVariantSql,
            as: 'variants',
            attributes: ['id', 'size', 'quantity']
          }]
        }]
      });
      
      return formatPrice(populated);
    } catch (error) {
      throw new Error(`Error updating price: ${error.message}`);
    }
  },

  // Delete price by ID
  deletePrice: async (id) => {
    try {
      const variant = await ProductVariantSql.findByPk(id);
      
      if (!variant) {
        throw new Error('Price not found');
      }
      
      await variant.update({ isActive: false });
      
      return formatPrice(variant);
    } catch (error) {
      throw new Error(`Error deleting price: ${error.message}`);
    }
  },

  // Get prices by product ID
  getPricesByProduct: async (productId) => {
    try {
      const variants = await ProductVariantSql.findAll({
        where: { product_id: productId, isActive: true },
        include: [{
          model: ProductSql,
          as: 'product',
          attributes: ['id', 'productName'],
          include: [{
            model: ProductVariantSql,
            as: 'variants',
            attributes: ['id', 'size', 'quantity']
          }]
        }]
      });
      
      return variants.map(formatPrice);
    } catch (error) {
      throw new Error(`Error fetching prices for product: ${error.message}`);
    }
  },

  // Get price by product and variant
  getPriceByProductAndVariant: async (productId, variantId) => {
    try {
      const variant = await ProductVariantSql.findOne({
        where: {
          product_id: productId,
          id: variantId,
          isActive: true
        },
        include: [{
          model: ProductSql,
          as: 'product',
          attributes: ['id', 'productName'],
          include: [{
            model: ProductVariantSql,
            as: 'variants',
            attributes: ['id', 'size', 'quantity']
          }]
        }]
      });
      
      return formatPrice(variant);
    } catch (error) {
      throw new Error(`Error fetching price by product and variant: ${error.message}`);
    }
  }
};

module.exports = priceService;