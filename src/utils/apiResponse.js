function success(res, { statusCode = 200, message = 'OK', data = null, meta = undefined }) {
  const body = { success: true, message, data };
  if (meta !== undefined) body.meta = meta;
  return res.status(statusCode).json(body);
}

function fail(res, { statusCode = 400, message = 'Request failed', data = null }) {
  return res.status(statusCode).json({ success: false, message, data });
}

module.exports = { success, fail };
