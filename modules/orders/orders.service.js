const ordersRepository = require('./orders.repository');
const AppError = require('../../errors/AppError');

const createOrder = async ({
  organizationId,
  customerId,
  items,
  createdBy,
  idempotencyKey,
}) => {
  if (!idempotencyKey) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Idempotency-Key header is required');
  }

  if (!customerId || !items || items.length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Customer ID and at least one item are required');
  }

  try {
    return await ordersRepository.runInTransaction(async (client) => {
      // 1. Calculate the total server-side to prevent tampering
      let total = 0;
      for (const item of items) {
        total += (item.quantity * item.unit_price);
      }

      // 2. Insert the main DRAFT order
      const newOrder = await ordersRepository.createOrder(
        { organizationId, customerId, total, idempotencyKey, createdBy },
        client
      );

      // 3. Insert all the individual order items
      for (const item of items) {
        await ordersRepository.createOrderItem({ orderId: newOrder.id, item }, client);
      }

      await ordersRepository.createAuditLog(
        {
          organizationId,
          actorId: createdBy,
          action: 'CREATED_ORDER',
          resourceType: 'order',
          resourceId: newOrder.id,
        },
        client
      );

      return {
        ...newOrder,
        items,
      };
    });
  } catch (error) {
    // Catch the specific unique constraint violation for the Idempotency Key
    if (error.code === '23505') {
      throw new AppError(409, 'CONFLICT', 'An order with this Idempotency-Key was already created.');
    }
    throw error;
  }
};

const reserveOrder = async ({ orderId, organizationId, actorId }) => {
  return ordersRepository.runInTransaction(async (client) => {
    // 1. Check if order exists and is in DRAFT state
    const order = await ordersRepository.findOrderStatus({ orderId, organizationId }, client);

    if (!order) {
      throw new AppError(400, 'BAD_REQUEST', 'Order not found');
    }
    if (order.status !== 'DRAFT') {
      throw new AppError(400, 'BAD_REQUEST', 'Order is not in DRAFT status');
    }

    // 2. Fetch the items for this order
    const items = await ordersRepository.findOrderItems(orderId, client);

    // 3. Loop through items and securely lock the inventory rows
    for (const item of items) {
      const inv = await ordersRepository.findInventoryForUpdate(
        {
          productId: item.product_id,
          warehouseId: item.warehouse_id,
          organizationId,
        },
        client
      );

      if (!inv) {
        throw new AppError(
          400,
          'BAD_REQUEST',
          `Inventory record not found for product ${item.product_id}`
        );
      }

      const available = inv.quantity - inv.quantity_reserved; // Calculate real available stock

      if (available < item.quantity) {
        throw new AppError(
          400,
          'BAD_REQUEST',
          `Insufficient inventory for product ${item.product_id}. Only ${available} available.`
        );
      }

      // 4. Reserve the stock
      await ordersRepository.reserveInventory(
        {
          quantity: item.quantity,
          productId: item.product_id,
          warehouseId: item.warehouse_id,
        },
        client
      );
    }

    // 5. Update the order status and set expiration (e.g., 15 minutes from now)
    const updatedOrder = await ordersRepository.markOrderReserved(orderId, client);

    await ordersRepository.createAuditLog(
      {
        organizationId,
        actorId,
        action: 'RESERVED_ORDER',
        resourceType: 'order',
        resourceId: orderId,
      },
      client
    );

    return updatedOrder;
  });
};

const confirmOrder = async ({ orderId, organizationId, actorId }) => {
  return ordersRepository.runInTransaction(async (client) => {
    const order = await ordersRepository.findOrderStatusForUpdate(
      { orderId, organizationId },
      client
    );

    if (!order) {
      throw new AppError(400, 'BAD_REQUEST', 'Order not found');
    }
    if (order.status !== 'RESERVED') {
      throw new AppError(400, 'BAD_REQUEST', 'Order must be RESERVED before confirming');
    }

    const updatedOrder = await ordersRepository.markOrderConfirmed(orderId, client);

    await ordersRepository.createAuditLog(
      {
        organizationId,
        actorId,
        action: 'CONFIRMED_ORDER',
        resourceType: 'order',
        resourceId: orderId,
      },
      client
    );

    return updatedOrder;
  });
};

const cancelOrder = async ({ orderId, organizationId, actorId }) => {
  return ordersRepository.runInTransaction(async (client) => {
    const order = await ordersRepository.findOrderStatusForUpdate(
      { orderId, organizationId },
      client
    );

    if (!order) {
      throw new AppError(400, 'BAD_REQUEST', 'Order not found');
    }
    const currentStatus = order.status;

    if (currentStatus === 'FULFILLED' || currentStatus === 'CANCELLED') {
      throw new AppError(
        400,
        'BAD_REQUEST',
        `Cannot cancel an order that is already ${currentStatus}`
      );
    }

    // If the order was holding stock, we must release it back to the warehouse
    if (currentStatus === 'RESERVED' || currentStatus === 'CONFIRMED') {
      const items = await ordersRepository.findOrderItems(orderId, client);

      for (const item of items) {
        await ordersRepository.releaseReservedInventory(
          {
            quantity: item.quantity,
            productId: item.product_id,
            warehouseId: item.warehouse_id,
          },
          client
        );
      }
    }

    const updatedOrder = await ordersRepository.markOrderCancelled(orderId, client);

    await ordersRepository.createAuditLog(
      {
        organizationId,
        actorId,
        action: 'CANCELLED_ORDER',
        resourceType: 'order',
        resourceId: orderId,
      },
      client
    );

    return updatedOrder;
  });
};

const fulfillOrder = async ({ orderId, organizationId, actorId }) => {
  return ordersRepository.runInTransaction(async (client) => {
    // 1. Lock the order and verify it is CONFIRMED
    const order = await ordersRepository.findOrderStatusForUpdate(
      { orderId, organizationId },
      client
    );

    if (!order) {
      throw new AppError(400, 'BAD_REQUEST', 'Order not found');
    }
    if (order.status !== 'CONFIRMED') {
      throw new AppError(400, 'BAD_REQUEST', 'Order must be CONFIRMED before it can be fulfilled');
    }

    // 2. Fetch the items
    const items = await ordersRepository.findOrderItems(orderId, client);

    // 3. Permanently remove the inventory (subtract from BOTH total and reserved)
    for (const item of items) {
      await ordersRepository.deductFulfilledInventory(
        {
          quantity: item.quantity,
          productId: item.product_id,
          warehouseId: item.warehouse_id,
        },
        client
      );
    }

    // 4. Mark the order as FULFILLED
    const updatedOrder = await ordersRepository.markOrderFulfilled(orderId, client);

    await ordersRepository.createAuditLog(
      {
        organizationId,
        actorId,
        action: 'FULFILLED_ORDER',
        resourceType: 'order',
        resourceId: orderId,
      },
      client
    );

    return updatedOrder;
  });
};

const getOrders = async (organizationId) => {
  return ordersRepository.findOrdersByOrganizationId(organizationId);
};

const getOrderById = async ({ orderId, organizationId }) => {
  const order = await ordersRepository.findOrderById({ orderId, organizationId });

  if (!order) {
    throw new AppError(404, 'NOT_FOUND', 'Order not found');
  }

  const items = await ordersRepository.findOrderItemDetails(orderId);

  return {
    ...order,
    items,
  };
};

module.exports = {
  createOrder,
  reserveOrder,
  confirmOrder,
  cancelOrder,
  fulfillOrder,
  getOrders,
  getOrderById,
};
