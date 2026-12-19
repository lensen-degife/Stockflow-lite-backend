const auditRepository = require('./audit.repository');
const AppError = require('../../errors/AppError');

const MAX_LIMIT = 100;

const parseDate = (value, fieldName) => {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError(400, 'VALIDATION_ERROR', `Invalid ${fieldName} date format`);
  }
  return parsed.toISOString();
};

const getAuditLogs = async ({
  organizationId,
  actorId,
  action,
  resourceType,
  startDate,
  endDate,
  limit = MAX_LIMIT,
}) => {
  if (!organizationId) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Organization context is required');
  }

  const normalizedStartDate = parseDate(startDate, 'start_date');
  const normalizedEndDate = parseDate(endDate, 'end_date');

  if (
    normalizedStartDate &&
    normalizedEndDate &&
    new Date(normalizedStartDate) > new Date(normalizedEndDate)
  ) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'start_date must be earlier than or equal to end_date'
    );
  }

  const safeLimit = Math.min(Math.max(Number(limit) || MAX_LIMIT, 1), MAX_LIMIT);

  return auditRepository.findAuditLogs({
    organizationId,
    actorId: actorId ? String(actorId).trim() : null,
    action: action ? String(action).trim() : null,
    resourceType: resourceType ? String(resourceType).trim() : null,
    startDate: normalizedStartDate,
    endDate: normalizedEndDate,
    limit: safeLimit,
  });
};

module.exports = {
  getAuditLogs,
};