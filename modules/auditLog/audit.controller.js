const auditService = require('./audit.service');
const AppError = require('../../errors/AppError');

const getAuditLogs = async (req, res, next) => {
  try {
    const organizationId = req.user?.organizationId;
    const { actor_id, action, resource_type, start_date, end_date, limit } = req.query;

    const logs = await auditService.getAuditLogs({
      organizationId,
      actorId: actor_id,
      action,
      resourceType: resource_type,
      startDate: start_date,
      endDate: end_date,
      limit,
    });

    return res.status(200).json({ success: true, data: logs });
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

module.exports = { getAuditLogs };