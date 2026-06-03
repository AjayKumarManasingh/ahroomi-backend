const priceService = require('../services/price.service');

exports.createPrice = async (req, res) => {
  try {
    const priceData = req.body;
    
    // Validate required fields
    if (!priceData.product || !priceData.mrp || !priceData.sellingPrice) {
      return res.status(400).json({
        data: null,
        outcome: false,
        message: "Product, MRP, and Selling Price are required fields"
      });
    }
    
    const price = await priceService.createPrice(priceData);
    
    res.status(201).json({
      data: price,
      outcome: true,
      message: "Price created successfully"
    });
  } catch (error) {
    console.error("Error creating price:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error creating price: " + error.message
    });
  }
};

exports.getAllPrices = async (req, res) => {
  try {
    const { page = 1, limit = 10, search = '', product = '', variant = '' } = req.query;
    
    const filters = {};
    if (product) filters.product = product;
    if (variant) filters.variant = variant;
    
    const options = { page: parseInt(page), limit: parseInt(limit), search };
    
    const result = await priceService.getAllPrices(filters, options);
    
    res.status(200).json({
      data: result.prices,
      outcome: true,
      message: "Prices fetched successfully",
      totalPages: result.totalPages,
      currentPage: result.currentPage,
      total: result.total
    });
  } catch (error) {
    console.error("Error fetching prices:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error fetching prices: " + error.message
    });
  }
};

exports.getPriceById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const price = await priceService.getPriceById(id);
    
    res.status(200).json({
      data: price,
      outcome: true,
      message: "Price fetched successfully"
    });
  } catch (error) {
    console.error("Error fetching price:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error fetching price: " + error.message
    });
  }
};

exports.updatePrice = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    
    const price = await priceService.updatePrice(id, updateData);
    
    res.status(200).json({
      data: price,
      outcome: true,
      message: "Price updated successfully"
    });
  } catch (error) {
    console.error("Error updating price:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error updating price: " + error.message
    });
  }
};

exports.deletePrice = async (req, res) => {
  try {
    const { id } = req.params;
    
    const price = await priceService.deletePrice(id);
    
    res.status(200).json({
      data: price,
      outcome: true,
      message: "Price deleted successfully"
    });
  } catch (error) {
    console.error("Error deleting price:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error deleting price: " + error.message
    });
  }
};

exports.getPricesByProduct = async (req, res) => {
  try {
    const { productId } = req.params;
    
    const prices = await priceService.getPricesByProduct(productId);
    
    res.status(200).json({
      data: prices,
      outcome: true,
      message: "Prices for product fetched successfully"
    });
  } catch (error) {
    console.error("Error fetching prices for product:", error);
    res.status(500).json({
      data: null,
      outcome: false,
      message: "Error fetching prices for product: " + error.message
    });
  }
};