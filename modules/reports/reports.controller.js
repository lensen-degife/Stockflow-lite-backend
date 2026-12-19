const reportsService = require('./reports.service');
const AppError = require('../../errors/AppError');

// GET /reports/low-stock
const getLowStockReport = async (req, res, next) => {
  try {
    const organizationId = req.user.organizationId;
    const { threshold } = req.query;

    const report = await reportsService.getLowStockReport({ organizationId, threshold });
    return res.status(200).json({
      success: true,
      meta: report.meta,
      data: report.data,
    });
  } catch (error) {
    if (error instanceof AppError) {
      return res.status(error.statusCode).json({
        success: false,
        error: { code: error.code, message: error.message },
      });
    }

    return next(error);
  }
};

module.exports = { getLowStockReport };
