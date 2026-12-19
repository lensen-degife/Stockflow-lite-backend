const db = require('../../config/db');

const createUser = async ({ name, email, passwordHash }) => {
  const result = await db.query(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, name, email, created_at`,
    [name, email, passwordHash]
  );
  return result.rows[0];
};

const findUserByEmail = async (email) => {
  const result = await db.query(
    'SELECT * FROM users WHERE email = $1',
    [email]
  );
  return result.rows[0] || null;
};

const findPrimaryMembership = async (userId) => {
  const result = await db.query(
    `SELECT om.organization_id, om.role, o.name AS organization_name
     FROM organization_members om
     LEFT JOIN organizations o ON o.id = om.organization_id
     WHERE om.user_id = $1
     ORDER BY om.created_at ASC
     LIMIT 1`,
    [userId]
  );
  return result.rows[0] || null;
};

const findUserById = async (userId) => {
  const result = await db.query(
    'SELECT id, name, email, created_at FROM users WHERE id = $1',
    [userId]
  );
  return result.rows[0] || null;
};

module.exports = {
  createUser,
  findUserByEmail,
  findPrimaryMembership,
  findUserById,
};