function sendSuccess(res, data = null, statusCode = 200, message = undefined) {
  const payload = { success: true, data };
  if (message) payload.message = message;
  return res.status(statusCode).json(payload);
}

function sendError(res, message, statusCode = 500, code = 'ERROR', details = null) {
  const error = { message, code };
  if (details) error.details = details;
  return res.status(statusCode).json({ success: false, error });
}

function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = { sendSuccess, sendError, asyncHandler };
