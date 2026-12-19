const authService = require('../services/authService');
const { sendSuccess, asyncHandler } = require('../utils/response');

const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.body);
  return sendSuccess(res, result, 201, 'Account created successfully');
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  return sendSuccess(res, result, 200, 'Signed in successfully');
});

const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, { user: authService.sanitizeUser(req.user) });
});

module.exports = { register, login, getMe };
