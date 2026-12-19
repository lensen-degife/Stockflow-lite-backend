const db = require('../../config/db');

const createWarehouse = async ({ organizationId, name, location }) => {
  const result = await db.query(
    'INSERT INTO warehouses (organization_id, name, location) VALUES ($1, $2, $3) RETURNING id, name, location',
    [organizationId, name, location]
  );
  return result.rows[0];
};

const findWarehousesByOrganizationId = async (organizationId) => {
  const result = await db.query(
    'SELECT id, name, location FROM warehouses WHERE organization_id = $1',
    [organizationId]
  );
  return result.rows;
};

const findWarehouseById = async ({ warehouseId, organizationId }) => {
  // Multi-tenancy check: Must match BOTH warehouse ID and organization ID
  const result = await db.query(
    'SELECT id, name, location FROM warehouses WHERE id = $1 AND organization_id = $2',
    [warehouseId, organizationId]
  );
  return result.rows[0] || null;
};

module.exports = {
  createWarehouse,
  findWarehousesByOrganizationId,
  findWarehouseById,
};
