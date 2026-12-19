const ordersService = require('./orders.service');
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

// POST /orders
const createOrder = async (req, res, next) => {
  try {
    const { customer_id, items } = req.body;
    const organizationId = req.user.organizationId;
    const createdBy = req.user.userId;
    const idempotencyKey = req.headers['idempotency-key']; // Read from headers

    const order = await ordersService.createOrder({
      organizationId,
      customerId: customer_id,
      items,
      createdBy,
      idempotencyKey,
    });

    return res.status(201).json({ success: true, data: order });
  } catch (error) {
    return handleError(res, next, error);
  }
};

// POST /orders/:orderId/reserve
const reserveOrder = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const organizationId = req.user.organizationId;
    const actorId = req.user.userId;

    const updatedOrder = await ordersService.reserveOrder({ orderId, organizationId, actorId });
    return res.status(200).json({ success: true, data: updatedOrder });
  } catch (error) {
    return handleError(res, next, error);
  }
};

// POST /orders/:orderId/confirm
const confirmOrder = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const organizationId = req.user.organizationId;
    const actorId = req.user.userId;

    const updatedOrder = await ordersService.confirmOrder({ orderId, organizationId, actorId });
    return res.status(200).json({ success: true, data: updatedOrder });
  } catch (error) {
    return handleError(res, next, error);
  }
};

// POST /orders/:orderId/cancel
const cancelOrder = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const organizationId = req.user.organizationId;
    const actorId = req.user.userId;

    const updatedOrder = await ordersService.cancelOrder({ orderId, organizationId, actorId });
    return res.status(200).json({ success: true, data: updatedOrder });
  } catch (error) {
    return handleError(res, next, error);
  }
};

// POST /orders/:orderId/fulfill
const fulfillOrder = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const organizationId = req.user.organizationId;
    const actorId = req.user.userId;

    const updatedOrder = await ordersService.fulfillOrder({ orderId, organizationId, actorId });
    return res.status(200).json({ success: true, data: updatedOrder });
  } catch (error) {
    return handleError(res, next, error);
  }
};

// GET /orders
const getOrders = async (req, res, next) => {
  try {
    const organizationId = req.user.organizationId;

    const orders = await ordersService.getOrders(organizationId);
    return res.status(200).json({ success: true, data: orders });
  } catch (error) {
    return handleError(res, next, error);
  }
};

// GET /orders/:orderId
const getOrderById = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const organizationId = req.user.organizationId;

    const order = await ordersService.getOrderById({ orderId, organizationId });
    return res.status(200).json({ success: true, data: order });
  } catch (error) {
    return handleError(res, next, error);
  }
};

module.exports = { createOrder, reserveOrder, confirmOrder, cancelOrder, fulfillOrder, getOrders, getOrderById };
