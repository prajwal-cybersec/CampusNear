// Parses comma-separated CLIENT_URL values into normalized origin strings (no trailing slashes).
export function getAllowedOrigins() {
  const raw = process.env.CLIENT_URL || 'http://localhost:5173';
  return raw
    .split(',')
    .map((u) => u.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

const LOCAL_DEV_ORIGIN_RE =
  /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/;

export function isLocalDevOrigin(origin) {
  return LOCAL_DEV_ORIGIN_RE.test(origin);
}
