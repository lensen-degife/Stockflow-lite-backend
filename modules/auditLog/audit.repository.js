const db = require('../../config/db');

const ALLOWED_FILTERS = [
  { key: 'actorId', column: 'actor_id', operator: '=' },
  { key: 'action', column: 'action', operator: '=' },
  { key: 'resourceType', column: 'resource_type', operator: '=' },
  { key: 'startDate', column: 'created_at', operator: '>=' },
  { key: 'endDate', column: 'created_at', operator: '<=' },
];

const findAuditLogs = async ({
  organizationId,
  actorId,
  action,
  resourceType,
  startDate,
  endDate,
  limit = 100,
}) => {
  let queryText = `
    SELECT id, actor_id, action, resource_type, resource_id, created_at
    FROM audit_logs
    WHERE organization_id = $1
  `;
  const queryParams = [organizationId];
  let paramIndex = 2;

  const filters = { actorId, action, resourceType, startDate, endDate };

  for (const { key, column, operator } of ALLOWED_FILTERS) {
    const value = filters[key];
    if (value !== undefined && value !== null && value !== '') {
      queryText += ` AND ${column} ${operator} $${paramIndex}`;
      queryParams.push(value);
      paramIndex++;
    }
  }

  queryText += ` ORDER BY created_at DESC LIMIT $${paramIndex}`;
  queryParams.push(limit);

  const result = await db.query(queryText, queryParams);
  return result.rows;
};

module.exports = {
  findAuditLogs,
};