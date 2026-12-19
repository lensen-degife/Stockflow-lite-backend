const db = require('../../config/db');

const runInTransaction = async (callback) => {
  const client = await db.connect();

  try {
    await client.query('BEGIN'); // Start transaction
    const result = await callback(client);
    await client.query('COMMIT'); // Save both actions
    return result;
  } catch (error) {
    await client.query('ROLLBACK'); // Undo everything if anything failed
    throw error;
  } finally {
    client.release(); // Always release the connection back to the pool
  }
};

const createOrganization = async ({ name, slug }, client = db) => {
  const orgResult = await client.query(
    'INSERT INTO organizations (name, slug) VALUES ($1, $2) RETURNING id, name, slug, created_at',
    [name, slug]
  );
  return orgResult.rows[0];
};

const addOrganizationMember = async ({ organizationId, userId, role }, client = db) => {
  await client.query(
    'INSERT INTO organization_members (organization_id, user_id, role) VALUES ($1, $2, $3)',
    [organizationId, userId, role]
  );
};

const findUserIdByEmail = async (email) => {
  const userResult = await db.query('SELECT id FROM users WHERE email = $1', [email]);
  return userResult.rows[0] || null;
};

const findOrganizationById = async (organizationId) => {
  const result = await db.query(
    'SELECT id, name, slug, created_at FROM organizations WHERE id = $1',
    [organizationId]
  );
  return result.rows[0] || null;
};

const findMembersByOrganizationId = async (organizationId) => {
  const result = await db.query(
    `SELECT u.id, u.name, u.email, om.role, om.created_at 
     FROM organization_members om 
     JOIN users u ON om.user_id = u.id 
     WHERE om.organization_id = $1`,
    [organizationId]
  );
  return result.rows;
};

module.exports = {
  runInTransaction,
  createOrganization,
  addOrganizationMember,
  findUserIdByEmail,
  findOrganizationById,
  findMembersByOrganizationId,
};
