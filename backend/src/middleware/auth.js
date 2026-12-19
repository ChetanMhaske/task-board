const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const { query } = require('../config/db');
const AppError = require('../utils/AppError');
const { asyncHandler } = require('../utils/response');

const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Authentication token missing', 401, 'UNAUTHORIZED');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch (err) {
    const message = err.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token';
    throw new AppError(message, 401, 'UNAUTHORIZED');
  }

  const userRes = await query(
    'SELECT id, name, email, created_at FROM users WHERE id = $1',
    [payload.sub]
  );
  if (userRes.rowCount === 0) {
    throw new AppError('User account no longer exists', 401, 'UNAUTHORIZED');
  }

  req.user = userRes.rows[0];
  next();
});

module.exports = { authenticate };
