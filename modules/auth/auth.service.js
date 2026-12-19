const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const authRepository = require('./auth.repository');
const AppError = require('../../errors/AppError')

const SALT_ROUNDS = 10;

const registerUser = async ({ name, email, password }) => {
  if (!name || !email || !password) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Name, email, and password are required');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  try {
    return await authRepository.createUser({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
    });
  } catch (error) {
    if (error.code === '23505') {
      throw new AppError(409, 'CONFLICT', 'Email is already in use.');
    }
    throw error;
  }
};

const loginUser = async ({ email, password }) => {
  if (!email || !password) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Email and password are required');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await authRepository.findUserByEmail(normalizedEmail);

  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw new AppError(401, 'AUTHENTICATION_ERROR', 'Invalid credentials');
  }

  const member = await authRepository.findPrimaryMembership(user.id);
  const organizationId = member ? member.organization_id : null;
  const organizationName = member ? member.organization_name : null;
  const role = member ? member.role : null;

  const token = jwt.sign(
    {
      userId: user.id,
      organization_id: organizationId,
      role,
    },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  );

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      organization_id: organizationId,
      organization_name: organizationName,
    },
  };
};

const getCurrentUser = async (userId) => {
  const user = await authRepository.findUserById(userId);
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }
  return user;
};

module.exports = {
  AppError,
  registerUser,
  loginUser,
  getCurrentUser,
};