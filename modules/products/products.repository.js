const db = require('../../config/db');

const createProduct = async ({ organizationId, sku, name, price }) => {
  const result = await db.query(
    'INSERT INTO products (organization_id, sku, name, price) VALUES ($1, $2, $3, $4) RETURNING id, sku, name, price, status',
    [organizationId, sku, name, price]
  );
  return result.rows[0];
};

const findProducts = async ({ organizationId, search, status, sortBy, sortOrder, limit, offset }) => {
  const queryParams = [organizationId];
  let queryText = 'SELECT id, sku, name, price, status FROM products WHERE organization_id = $1';
  let paramIndex = 2;

  // Search by name
  if (search) {
    queryText += ` AND name ILIKE $${paramIndex}`; // ILIKE is case-insensitive in Postgres
    queryParams.push(`%${search}%`);
    paramIndex++;
  }

  // Filter by status
  if (status) {
    queryText += ` AND status = $${paramIndex}`;
    queryParams.push(status);
    paramIndex++;
  }

  queryText += ` ORDER BY ${sortBy} ${sortOrder} LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
  queryParams.push(limit, offset);

  const result = await db.query(queryText, queryParams);
  return result.rows;
};

module.exports = {
  createProduct,
  findProducts,
};
