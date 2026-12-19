const inventoryRepository = require('./inventory.repository');
const AppError = require('../../errors/AppError');

const adjustStock = async ({ organizationId, productId, warehouseId, quantityChange }) => {
  if (!productId || !warehouseId || quantityChange === undefined) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Product ID, Warehouse ID, and quantity_change are required'
    );
  }

  return inventoryRepository.runInTransaction(async (client) => {
    // 1. Verify the product belongs to this organization
    const product = await inventoryRepository.findProductInOrganization(
      { productId, organizationId },
      client
    );
    if (!product) {
      throw new AppError(400, 'BAD_REQUEST', 'Product not found in your organization');
    }

    // 2. Verify the warehouse belongs to this organization
    const warehouse = await inventoryRepository.findWarehouseInOrganization(
      { warehouseId, organizationId },
      client
    );
    if (!warehouse) {
      throw new AppError(400, 'BAD_REQUEST', 'Warehouse not found in your organization');
    }

    // 3. UPSERT the inventory level
    const inventory = await inventoryRepository.upsertInventoryLevel(
      { organizationId, productId, warehouseId, quantityChange },
      client
    );

    // Prevent negative inventory
    if (inventory.quantity < 0) {
      throw new AppError(400, 'BAD_REQUEST', 'Insufficient stock for this transaction');
    }

    return inventory;
  });
};

const getInventory = async (organizationId) => {
  return inventoryRepository.findInventoryByOrganizationId(organizationId);
};

const transferStock = async ({
  organizationId,
  userId,
  productId,
  fromWarehouseId,
  toWarehouseId,
  quantity,
}) => {
  if (fromWarehouseId === toWarehouseId) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Cannot transfer to the same warehouse');
  }

  try {
    await inventoryRepository.runInTransaction(async (client) => {
      // 1. Deduct from Source Warehouse
      const deducted = await inventoryRepository.deductSourceInventory(
        { quantity, productId, fromWarehouseId, organizationId },
        client
      );

      if (!deducted) {
        throw new AppError(400, 'INSUFFICIENT_INVENTORY', 'Not enough stock to transfer');
      }

      // 2. Add to Destination Warehouse
      await inventoryRepository.addDestinationInventory(
        { organizationId, toWarehouseId, productId, quantity },
        client
      );

      // 3. Write OUT movement
      await inventoryRepository.createTransferOutMovement(
        { organizationId, fromWarehouseId, productId, quantity },
        client
      );

      // 4. Write IN movement
      await inventoryRepository.createTransferInMovement(
        { organizationId, toWarehouseId, productId, quantity },
        client
      );

      // 5. Audit Log
      await inventoryRepository.createTransferAuditLog(
        { organizationId, userId, productId },
        client
      );
    });

    return { message: 'Transfer successful' };
  } catch (error) {
    // Catch our database CHECK constraint violation for negative stock
    if (error.code === '23514') {
      throw new AppError(400, 'INSUFFICIENT_INVENTORY', 'Not enough stock to transfer');
    }
    throw error;
  }
};

module.exports = {
  adjustStock,
  getInventory,
  transferStock,
};
