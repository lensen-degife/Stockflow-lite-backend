const productsService = require('./products.service');
const AppError = require('../../errors/AppError');

const handleError = (res, next, error) => {
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({
      success: false,
      error: { code: error.code, message: error.message },
    });
  }

  return next(error);
};

// POST /products
const createProduct = async (req, res, next) => {
  try {
    const { sku, name, price } = req.body;
    const organizationId = req.user.organizationId; // Supplied by requireRole middleware

    const product = await productsService.createProduct({ organizationId, sku, name, price });
    return res.status(201).json({ success: true, data: product });
  } catch (error) {
    return handleError(res, next, error);
  }
};

// GET /products
const getProducts = async (req, res, next) => {
  try {
    const organizationId = req.user.organizationId;
    const { search, status, sortBy, sortOrder, page, limit } = req.query;

    const result = await productsService.getProducts({
      organizationId,
      search,
      status,
      sortBy,
      sortOrder,
      page,
      limit,
    });

    return res.status(200).json({
      success: true,
      count: result.count,
      page: result.page,
      data: result.data,
    });
  } catch (error) {
    return handleError(res, next, error);
  }
};

module.exports = { createProduct, getProducts };
