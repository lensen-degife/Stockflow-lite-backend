const warehousesRepository = require('./warehouses.repository');
const AppError = require('../../errors/AppError');

const createWarehouse = async ({ organizationId, name, location }) => {
  if (!name) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Warehouse name is required');
  }

  return warehousesRepository.createWarehouse({ organizationId, name, location });
};

const getWarehouses = async (organizationId) => {
  return warehousesRepository.findWarehousesByOrganizationId(organizationId);
};

const getWarehouseById = async ({ warehouseId, organizationId }) => {
  const warehouse = await warehousesRepository.findWarehouseById({ warehouseId, organizationId });

  if (!warehouse) {
    throw new AppError(404, 'NOT_FOUND', 'Warehouse not found');
  }

  return warehouse;
};

module.exports = {
  createWarehouse,
  getWarehouses,
  getWarehouseById,
};
