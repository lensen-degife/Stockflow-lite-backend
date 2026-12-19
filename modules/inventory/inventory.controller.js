const inventoryService = require('./inventory.service');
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

// POST /inventory/adjust
const adjustStock = async (req, res, next) => {
  try {
    const { product_id, warehouse_id, quantity_change } = req.body;
    const organizationId = req.user.organizationId;

    const inventory = await inventoryService.adjustStock({
      organizationId,
      productId: product_id,
      warehouseId: warehouse_id,
      quantityChange: quantity_change,
    });

    return res.status(200).json({ success: true, data: inventory });
  } catch (error) {
    return handleError(res, next, error);
  }
};

// GET /inventory
// See all stock levels for the organization
const getInventory = async (req, res, next) => {
  try {
    const organizationId = req.user.organizationId;

    const inventory = await inventoryService.getInventory(organizationId);
    return res.status(200).json({ success: true, data: inventory });
  } catch (error) {
    return handleError(res, next, error);
  }
};

// POST /inventory/transfer
const transferStock = async (req, res, next) => {
  try {
    const { product_id, from_warehouse_id, to_warehouse_id, quantity } = req.body;
    const organizationId = req.user.organizationId;
    const userId = req.user.userId;

    const result = await inventoryService.transferStock({
      organizationId,
      userId,
      productId: product_id,
      fromWarehouseId: from_warehouse_id,
      toWarehouseId: to_warehouse_id,
      quantity,
    });

    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    return handleError(res, next, error);
  }
};

module.exports = { adjustStock, getInventory, transferStock };
