const logger = require("../logger");

module.exports = (err, req, res, next) => {
  logger.error({ err: err.message, stack: err.stack }, "unhandled error");
  if (res.headersSent) return next(err);
  const status = err.status && err.status < 500 ? err.status : 500;
  res.status(status).json({
    error: status < 500 ? err.message : "Internal server error",
  });
};
