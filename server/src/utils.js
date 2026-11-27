// Create an error that the global error handler turns into an HTTP response.
export function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// The largest value an INTEGER column in the database can hold.
const MAX_INT = 2147483647;

// Read a whole number greater than zero from user input, or throw a 400 error.
// "max" is the biggest value allowed. Without a limit, a huge number would reach the
// database, overflow its INTEGER column and crash the request with a server error.
export function positiveInt(value, label, max = MAX_INT) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw httpError(400, `${label} must be a whole number above 0`);
  if (n > max) throw httpError(400, `${label} must be at most ${max}`);
  return n;
}

// Read page and limit from the query string for paginated lists.
export function paging(q, defaultLimit = 10) {
  const page = Math.max(1, parseInt(q.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(q.limit, 10) || defaultLimit));
  return { page, limit, offset: (page - 1) * limit };
}
