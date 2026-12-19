const db = require('../../config/db');

const findLowStockItems = async ({ organizationId, threshold }) => {
  const reportQuery = `
    SELECT 
      p.id AS product_id, 
      p.name AS product_name, 
      p.sku, 
      SUM(i.quantity - i.quantity_reserved) AS total_available_stock
    FROM products p
    LEFT JOIN inventory_levels i ON p.id = i.product_id
    WHERE p.organization_id = $1
    GROUP BY p.id, p.name, p.sku
    HAVING SUM(i.quantity - i.quantity_reserved) < $2 OR SUM(i.quantity) IS NULL
    ORDER BY total_available_stock ASC;
  `;

  const result = await db.query(reportQuery, [organizationId, threshold]);
  return result.rows;
};

module.exports = {
  findLowStockItems,
};
