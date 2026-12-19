const productsRepository = require('./products.repository');
const AppError = require('../../errors/AppError');

const VALID_SORT_COLUMNS = ['name', 'price', 'sku'];

const createProduct = async ({ organizationId, sku, name, price }) => {
  if (!sku || !name || price === undefined) {
    throw new AppError(400, 'VALIDATION_ERROR', 'SKU, name, and price are required');
  }

  try {
    return await productsRepository.createProduct({ organizationId, sku, name, price });
  } catch (error) {
    if (error.code === '23505') { // Unique constraint violation (SKU already exists for this org)
      throw new AppError(409, 'CONFLICT', 'A product with this SKU already exists in your organization.');
    }
    throw error;
  }
};

const getProducts = async ({
  organizationId,
  search,
  status,
  sortBy = 'name',
  sortOrder = 'ASC',
  page = 1,
  limit = 10,
}) => {
  const offset = (page - 1) * limit;

  // Sorting (whitelist allowed columns to prevent SQL injection)
  const safeSortBy = VALID_SORT_COLUMNS.includes(sortBy) ? sortBy : 'name';
  const safeSortOrder = sortOrder.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

  const rows = await productsRepository.findProducts({
    organizationId,
    search,
    status,
    sortBy: safeSortBy,
    sortOrder: safeSortOrder,
    limit,
    offset,
  });

  return {
    count: rows.length,
    page: parseInt(page),
    data: rows,
  };
};

module.exports = {
  createProduct,
  getProducts,
};
