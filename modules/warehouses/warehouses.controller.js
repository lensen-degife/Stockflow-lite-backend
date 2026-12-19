const warehousesService = require('./warehouses.service');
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

// POST /warehouses
const createWarehouse = async (req, res, next) => {
  try {
    const { name, location } = req.body;
    const organizationId = req.user.organizationId;

    const warehouse = await warehousesService.createWarehouse({ organizationId, name, location });
    return res.status(201).json({ success: true, data: warehouse });
  } catch (error) {
    return handleError(res, next, error);
  }
};

// GET /warehouses
const getWarehouses = async (req, res, next) => {
  try {
    const organizationId = req.user.organizationId;

    const warehouses = await warehousesService.getWarehouses(organizationId);
    return res.status(200).json({ success: true, data: warehouses });
  } catch (error) {
    return handleError(res, next, error);
  }
};

// GET /warehouses/:warehouseId
const getWarehouseById = async (req, res, next) => {
  try {
    const { warehouseId } = req.params;
    const organizationId = req.user.organizationId;

    const warehouse = await warehousesService.getWarehouseById({ warehouseId, organizationId });
    return res.status(200).json({ success: true, data: warehouse });
  } catch (error) {
    return handleError(res, next, error);
  }
};

module.exports = { createWarehouse, getWarehouses, getWarehouseById };
