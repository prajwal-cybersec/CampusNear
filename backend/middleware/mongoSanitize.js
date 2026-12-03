// Custom NoSQL Injection Sanitizer compatible with Express 5.
// Why not express-mongo-sanitize?
// Express 5 implements req.query using read-only property getters on IncomingMessage.
// express-mongo-sanitize attempts to reassign req.query (req.query = ...), which throws a TypeError in Express 5.
// This middleware mutates object properties in-place, stripping any keys starting with "$" or containing "."
// across req.body, req.params, and req.query without reassigning getter references.

function cleanObject(obj) {
  if (!obj || typeof obj !== 'object') return;

  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.')) {
      delete obj[key];
    } else if (typeof obj[key] === 'object' && obj[key] !== null) {
      cleanObject(obj[key]);
    }
  }
}

export default function mongoSanitize(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    cleanObject(req.body);
  }
  if (req.params && typeof req.params === 'object') {
    cleanObject(req.params);
  }
  if (req.query && typeof req.query === 'object') {
    cleanObject(req.query);
  }
  next();
}
