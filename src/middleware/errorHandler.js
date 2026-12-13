const { sendError } = require('../utils/response');

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const statusCode = Number.isInteger(err.statusCode) ? err.statusCode : 500;
  const code = typeof err.code === 'string' ? err.code : 'INTERNAL_SERVER_ERROR';
  const isExpectedError = statusCode < 500 && err.name === 'HttpError';
  const message = isExpectedError
    ? err.message
    : 'An unexpected error occurred.';

  if (statusCode >= 500) {
    console.error(JSON.stringify({
      requestId: req.id,
      statusCode,
      code
    }));
  }

  return sendError(res, code, message, statusCode);
}

module.exports = errorHandler;
