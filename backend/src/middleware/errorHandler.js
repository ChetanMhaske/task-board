const AppError = require('../utils/AppError');
const { sendError } = require('../utils/response');

function notFoundHandler(req, res) {
  return sendError(res, `Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND');
}

function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return sendError(res, err.message, err.statusCode, err.code, err.details);
  }

  // Invalid JSON syntax in request body
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(res, 'Malformed JSON payload', 400, 'INVALID_JSON');
  }

  // PostgreSQL error codes
  if (err.code === '23505') {
    return sendError(res, 'A record with that unique value already exists', 409, 'CONFLICT');
  }
  if (err.code === '23503') {
    return sendError(res, 'Referenced resource does not exist', 400, 'INVALID_REFERENCE');
  }
  if (err.code === '22P02') {
    return sendError(res, 'Invalid input syntax', 400, 'INVALID_INPUT');
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('Unhandled error:', err);
  }
  return sendError(res, 'Internal server error', 500, 'INTERNAL_ERROR');
}

module.exports = { notFoundHandler, errorHandler };
