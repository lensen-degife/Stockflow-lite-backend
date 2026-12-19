const db = require('../../config/db');

const runInTransaction = async (callback) => {
  const client = await db.connect();

  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

const findProductInOrganization = async ({ productId, organizationId }, client = db) => {
  const result = await client.query(
    'SELECT id FROM products WHERE id = $1 AND organization_id = $2',
    [productId, organizationId]
  );
  return result.rows[0] || null;
};

const findWarehouseInOrganization = async ({ warehouseId, organizationId }, client = db) => {
  const result = await client.query(
    'SELECT id FROM warehouses WHERE id = $1 AND organization_id = $2',
    [warehouseId, organizationId]
  );
  return result.rows[0] || null;
};

const upsertInventoryLevel = async (
  { organizationId, productId, warehouseId, quantityChange },
  client = db
) => {
  const result = await client.query(`
    INSERT INTO inventory_levels (organization_id, product_id, warehouse_id, quantity)
    VALUES ($1, $2, $3, $4)
    ON CONFLICT (product_id, warehouse_id) 
    DO UPDATE SET quantity = inventory_levels.quantity + EXCLUDED.quantity, updated_at = CURRENT_TIMESTAMP
    RETURNING id, product_id, warehouse_id, quantity
  `, [organizationId, productId, warehouseId, quantityChange]);
  return result.rows[0];
};

const findInventoryByOrganizationId = async (organizationId) => {
  const result = await db.query(`
    SELECT i.product_id, i.warehouse_id, i.quantity, p.name AS product_name, p.sku, w.name AS warehouse_name
    FROM inventory_levels i
    JOIN products p ON i.product_id = p.id
    JOIN warehouses w ON i.warehouse_id = w.id
    WHERE i.organization_id = $1
    ORDER BY p.name ASC, w.name ASC
  `, [organizationId]);
  return result.rows;
};

const deductSourceInventory = async (
  { quantity, productId, fromWarehouseId, organizationId },
  client = db
) => {
  const result = await client.query(
    `UPDATE inventory 
     SET quantity_on_hand = quantity_on_hand - $1
     WHERE product_id = $2 AND warehouse_id = $3 AND organization_id = $4
     RETURNING quantity_on_hand`,
    [quantity, productId, fromWarehouseId, organizationId]
  );
  return result.rows[0] || null;
};

const addDestinationInventory = async (
  { organizationId, toWarehouseId, productId, quantity },
  client = db
) => {
  await client.query(
    `INSERT INTO inventory (organization_id, warehouse_id, product_id, quantity_on_hand)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (warehouse_id, product_id) 
     DO UPDATE SET quantity_on_hand = inventory.quantity_on_hand + EXCLUDED.quantity_on_hand`,
    [organizationId, toWarehouseId, productId, quantity]
  );
};

const createTransferOutMovement = async (
  { organizationId, fromWarehouseId, productId, quantity },
  client = db
) => {
  await client.query(
    `INSERT INTO inventory_movements (organization_id, warehouse_id, product_id, type, quantity)
     VALUES ($1, $2, $3, 'TRANSFER_OUT', $4)`,
    [organizationId, fromWarehouseId, productId, -quantity]
  );
};

const createTransferInMovement = async (
  { organizationId, toWarehouseId, productId, quantity },
  client = db
) => {
  await client.query(
    `INSERT INTO inventory_movements (organization_id, warehouse_id, product_id, type, quantity)
     VALUES ($1, $2, $3, 'TRANSFER_IN', $4)`,
    [organizationId, toWarehouseId, productId, quantity]
  );
};

const createTransferAuditLog = async ({ organizationId, userId, productId }, client = db) => {
  await client.query(
    `INSERT INTO audit_logs (organization_id, actor_id, action, resource_type, resource_id)
     VALUES ($1, $2, 'TRANSFERRED_STOCK', 'product', $3)`,
    [organizationId, userId, productId]
  );
};

module.exports = {
  runInTransaction,
  findProductInOrganization,
  findWarehouseInOrganization,
  upsertInventoryLevel,
  findInventoryByOrganizationId,
  deductSourceInventory,
  addDestinationInventory,
  createTransferOutMovement,
  createTransferInMovement,
  createTransferAuditLog,
};
