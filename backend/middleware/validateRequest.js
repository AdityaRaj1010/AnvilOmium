const mongoose = require("mongoose");

/**
 * Middleware that checks required body fields are present and non-empty.
 *
 * @param {string[]} fields - List of required field names
 * @returns {Function} Express middleware
 */
const requireFields = (fields = []) => (req, res, next) => {
  const missing = fields.filter((f) => {
    const val = req.body[f];
    return val === undefined || val === null || val === "";
  });

  if (missing.length > 0) {
    res.status(400);
    return next(new Error(`Missing required field(s): ${missing.join(", ")}`));
  }

  next();
};

/**
 * Middleware that validates a MongoDB ObjectId route parameter.
 *
 * @param {string} paramName - Route param name (e.g. "id", "campaignId")
 * @returns {Function} Express middleware
 */
const validateObjectId = (paramName = "id") => (req, res, next) => {
  const id = req.params[paramName];
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400);
    return next(new Error(`Invalid ${paramName}: "${id}" is not a valid ObjectId`));
  }
  next();
};

/**
 * Middleware that validates query parameter types.
 *
 * @param {object} schema - { fieldName: 'number'|'boolean'|'string' }
 * @returns {Function} Express middleware
 */
const validateQuery = (schema = {}) => (req, res, next) => {
  const errors = [];

  for (const [field, type] of Object.entries(schema)) {
    const val = req.query[field];
    if (val === undefined) continue; // Optional fields

    if (type === "number" && isNaN(Number(val))) {
      errors.push(`Query param "${field}" must be a number`);
    } else if (type === "boolean" && !["true", "false", "1", "0"].includes(val)) {
      errors.push(`Query param "${field}" must be a boolean`);
    }
  }

  if (errors.length > 0) {
    res.status(400);
    return next(new Error(errors.join("; ")));
  }

  next();
};

/**
 * Middleware that sanitises body fields by trimming strings and stripping unknown keys.
 *
 * @param {string[]} allowedFields - Fields to keep (others are stripped)
 * @returns {Function} Express middleware
 */
const sanitiseBody = (allowedFields = []) => (req, res, next) => {
  if (!req.body || typeof req.body !== "object") return next();

  const cleaned = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      cleaned[field] = typeof req.body[field] === "string"
        ? req.body[field].trim()
        : req.body[field];
    }
  }
  req.body = cleaned;
  next();
};

/**
 * Rate-limit guard for expensive agent endpoints.
 * Simple in-memory implementation — use express-rate-limit in production.
 */
const _requestCounts = new Map();
const agentRateLimit = (maxPerMinute = 10) => (req, res, next) => {
  const key  = `${req.ip}_${req.path}`;
  const now  = Date.now();
  const data = _requestCounts.get(key) || { count: 0, windowStart: now };

  if (now - data.windowStart > 60000) {
    data.count = 0;
    data.windowStart = now;
  }

  data.count++;
  _requestCounts.set(key, data);

  if (data.count > maxPerMinute) {
    res.status(429);
    return next(new Error(`Rate limit exceeded — max ${maxPerMinute} requests/minute on this endpoint`));
  }

  next();
};

module.exports = { requireFields, validateObjectId, validateQuery, sanitiseBody, agentRateLimit };