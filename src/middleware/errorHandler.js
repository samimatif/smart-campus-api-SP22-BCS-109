// Central error handler. Express recognises it by its four parameters.
function errorHandler(err, req, res, _next) {
  if (err.name === 'CastError' || err.name === 'ValidationError' || err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid request data' });
  }

  const status = err.status || err.statusCode || 500;
  if (status >= 500) {
    console.error(err);
    return res.status(status).json({ message: 'Internal server error' });
  }

  return res.status(status).json({ message: err.message });
}

module.exports = errorHandler;
