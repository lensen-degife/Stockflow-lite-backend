const customersService = require('./customers.service');

const handleError = (res, next, error) => {
  if (error instanceof customersService.AppError) {
    return res.status(error.statusCode).json({
      success: false,
      error: { code: error.code, message: error.message },
    });
  }

  return next(error);
};

const createCustomer = async (req, res, next) => {
  try {
    const organizationId = req.user?.organizationId;
    const customer = await customersService.createCustomer({
      organizationId,
      name: req.body?.name,
      email: req.body?.email,
      phone: req.body?.phone,
    });
    return res.status(201).json({ success: true, data: customer });
  } catch (error) {
    return handleError(res, next, error);
  }
};

const getCustomers = async (req, res, next) => {
  try {
    const organizationId = req.user?.organizationId;
    const customers = await customersService.getCustomers(organizationId);
    return res.status(200).json({ success: true, data: customers });
  } catch (error) {
    return handleError(res, next, error);
  }
};

module.exports = { createCustomer, getCustomers };