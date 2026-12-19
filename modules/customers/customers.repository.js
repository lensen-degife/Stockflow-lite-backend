const db = require('../../config/db');

const createCustomer = async ({ organizationId, name, email, phone }) => {
  const result = await db.query(
    `INSERT INTO customers (organization_id, name, email, phone)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, phone, created_at`,
    [organizationId, name, email, phone]
  );
  return result.rows[0];
};

const findCustomersByOrganization = async (organizationId) => {
  const result = await db.query(
    `SELECT id, name, email, phone, created_at
     FROM customers
     WHERE organization_id = $1
     ORDER BY name ASC`,
    [organizationId]
  );
  return result.rows;
};

module.exports = {
  createCustomer,
  findCustomersByOrganization,
};