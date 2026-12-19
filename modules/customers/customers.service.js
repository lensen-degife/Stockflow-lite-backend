const customersRepository = require('./customers.repository');
const AppError = require('../../errors/AppError');


const createCustomer = async ({ organizationId, name, email, phone }) => {
  if (!organizationId) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Organization context is required');
  }

  if (!name || !email) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Name and email are required');
  }

  const normalizedName = name.trim();
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedPhone = typeof phone === 'string' ? phone.trim() || null : phone ?? null;

  try {
    return await customersRepository.createCustomer({
      organizationId,
      name: normalizedName,
      email: normalizedEmail,
      phone: normalizedPhone,
    });
  } catch (error) {
    if (error.code === '23505') {
      throw new AppError(
        409,
        'CONFLICT',
        'A customer with this email already exists in your organization.'
      );
    }
    throw error;
  }
};

const getCustomers = async (organizationId) => {
  if (!organizationId) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Organization context is required');
  }

  return customersRepository.findCustomersByOrganization(organizationId);
};

module.exports = {
  AppError,
  createCustomer,
  getCustomers,
};