const authService = require('./auth.service');

const handleError = (res, label, error) => {
  if (error instanceof authService.AppError) {
    return res.status(error.statusCode).json({
      success: false,
      error: { code: error.code, message: error.message },
    });
  }

  console.error(`${label}:`, error);
  return res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred.' },
  });
};

const register = async (req, res) => {
  try {
    const user = await authService.registerUser(req.body);
    return res.status(201).json({ success: true, data: user });
  } catch (error) {
    return handleError(res, 'REGISTER ERROR', error);
  }
};

const login = async (req, res) => {
  try {
    const payload = await authService.loginUser(req.body);
    return res.status(200).json({ success: true, data: payload });
  } catch (error) {
    return handleError(res, 'LOGIN ERROR', error);
  }
};

const getMe = async (req, res) => {
  try {
    const user = await authService.getCurrentUser(req.user.userId);
    return res.status(200).json({ success: true, data: user });
  } catch (error) {
    return handleError(res, 'GET_ME ERROR', error);
  }
};

module.exports = { register, login, getMe };