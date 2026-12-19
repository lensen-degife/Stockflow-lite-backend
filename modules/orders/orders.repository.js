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

const createOrder = async (
  { organizationId, customerId, total, idempotencyKey, createdBy },
  client = db
) => {
  const orderResult = await client.query(`
    INSERT INTO orders (organization_id, customer_id, total, idempotency_key, created_by, status)
    VALUES ($1, $2, $3, $4, $5, 'DRAFT')
    RETURNING id, status, total, created_at
  `, [organizationId, customerId, total, idempotencyKey, createdBy]);
  return orderResult.rows[0];
};

const createOrderItem = async ({ orderId, item }, client = db) => {
  await client.query(`
    INSERT INTO order_items (order_id, product_id, warehouse_id, quantity, unit_price)
    VALUES ($1, $2, $3, $4, $5)
  `, [orderId, item.product_id, item.warehouse_id, item.quantity, item.unit_price]);
};

const createAuditLog = async (
  { organizationId, actorId, action, resourceType, resourceId },
  client = db
) => {
  await client.query(`
    INSERT INTO audit_logs (organization_id, actor_id, action, resource_type, resource_id)
    VALUES ($1, $2, $3, $4, $5)
  `, [organizationId, actorId, action, resourceType, resourceId]);
};

const findOrderStatus = async ({ orderId, organizationId }, client = db) => {
  const orderCheck = await client.query(
    'SELECT status FROM orders WHERE id = $1 AND organization_id = $2',
    [orderId, organizationId]
  );
  return orderCheck.rows[0] || null;
};

const findOrderStatusForUpdate = async ({ orderId, organizationId }, client = db) => {
  const orderCheck = await client.query(
    'SELECT status FROM orders WHERE id = $1 AND organization_id = $2 FOR UPDATE',
    [orderId, organizationId]
  );
  return orderCheck.rows[0] || null;
};

const findOrderItems = async (orderId, client = db) => {
  const items = await client.query(
    'SELECT product_id, warehouse_id, quantity FROM order_items WHERE order_id = $1',
    [orderId]
  );
  return items.rows;
};

const findInventoryForUpdate = async (
  { productId, warehouseId, organizationId },
  client = db
) => {
  const inventoryResult = await client.query(`
    SELECT quantity, quantity_reserved 
    FROM inventory_levels 
    WHERE product_id = $1 AND warehouse_id = $2 AND organization_id = $3
    FOR UPDATE
  `, [productId, warehouseId, organizationId]);
  return inventoryResult.rows[0] || null;
};

const reserveInventory = async ({ quantity, productId, warehouseId }, client = db) => {
  await client.query(`
    UPDATE inventory_levels 
    SET quantity_reserved = quantity_reserved + $1 
    WHERE product_id = $2 AND warehouse_id = $3
  `, [quantity, productId, warehouseId]);
};

const releaseReservedInventory = async ({ quantity, productId, warehouseId }, client = db) => {
  await client.query(`
    UPDATE inventory_levels 
    SET quantity_reserved = quantity_reserved - $1 
    WHERE product_id = $2 AND warehouse_id = $3
  `, [quantity, productId, warehouseId]);
};

const deductFulfilledInventory = async ({ quantity, productId, warehouseId }, client = db) => {
  await client.query(`
    UPDATE inventory_levels 
    SET quantity = quantity - $1, 
        quantity_reserved = quantity_reserved - $1 
    WHERE product_id = $2 AND warehouse_id = $3
  `, [quantity, productId, warehouseId]);
};

const markOrderReserved = async (orderId, client = db) => {
  const updatedOrder = await client.query(`
    UPDATE orders 
    SET status = 'RESERVED', reservation_expires_at = NOW() + INTERVAL '15 minutes'
    WHERE id = $1
    RETURNING id, status, reservation_expires_at
  `, [orderId]);
  return updatedOrder.rows[0];
};

const markOrderConfirmed = async (orderId, client = db) => {
  const updatedOrder = await client.query(`
    UPDATE orders SET status = 'CONFIRMED' WHERE id = $1 RETURNING id, status
  `, [orderId]);
  return updatedOrder.rows[0];
};

const markOrderCancelled = async (orderId, client = db) => {
  const updatedOrder = await client.query(`
    UPDATE orders SET status = 'CANCELLED' WHERE id = $1 RETURNING id, status
  `, [orderId]);
  return updatedOrder.rows[0];
};

const markOrderFulfilled = async (orderId, client = db) => {
  const updatedOrder = await client.query(`
    UPDATE orders SET status = 'FULFILLED' WHERE id = $1 RETURNING id, status
  `, [orderId]);
  return updatedOrder.rows[0];
};

const findOrdersByOrganizationId = async (organizationId) => {
  const query = `
    SELECT 
      o.id, 
      o.organization_id, 
      o.customer_id, 
      c.name AS customer_name, 
      o.status, 
      o.total, 
      o.created_at,
      COALESCE(COUNT(oi.id), 0)::int AS items_count
    FROM orders o
    LEFT JOIN customers c ON c.id = o.customer_id
    LEFT JOIN order_items oi ON oi.order_id = o.id
    WHERE o.organization_id = $1
    GROUP BY o.id, c.name
    ORDER BY o.created_at DESC
  `;

  const result = await db.query(query, [organizationId]);
  return result.rows;
};

const findOrderById = async ({ orderId, organizationId }) => {
  const orderResult = await db.query(
    `SELECT o.*, c.name as customer_name, c.email as customer_email 
     FROM orders o 
     LEFT JOIN customers c ON c.id = o.customer_id 
     WHERE o.id = $1 AND o.organization_id = $2`,
    [orderId, organizationId]
  );
  return orderResult.rows[0] || null;
};

const findOrderItemDetails = async (orderId) => {
  const itemsResult = await db.query(
    `SELECT oi.*, p.name as product_name, p.sku as product_sku, w.name as warehouse_name 
     FROM order_items oi 
     LEFT JOIN products p ON p.id = oi.product_id 
     LEFT JOIN warehouses w ON w.id = oi.warehouse_id 
     WHERE oi.order_id = $1`,
    [orderId]
  );
  return itemsResult.rows;
};

module.exports = {
  runInTransaction,
  createOrder,
  createOrderItem,
  createAuditLog,
  findOrderStatus,
  findOrderStatusForUpdate,
  findOrderItems,
  findInventoryForUpdate,
  reserveInventory,
  releaseReservedInventory,
  deductFulfilledInventory,
  markOrderReserved,
  markOrderConfirmed,
  markOrderCancelled,
  markOrderFulfilled,
  findOrdersByOrganizationId,
  findOrderById,
  findOrderItemDetails,
};
