// Configures secure cookies that adapt automatically between local development and production.
// In production (Vercel frontend + Render backend), cookies require sameSite: 'none' and secure: true.
// In local development, cookies use sameSite: 'lax' and secure: false so they work over http://localhost.

export function getAuthCookieOptions() {
  const isProduction = process.env.NODE_ENV === 'production';

  return {
    httpOnly: true, // Prevents client-side JavaScript from reading the cookie
    secure: isProduction, // HTTPS required in production
    sameSite: isProduction ? 'none' : 'lax', // 'none' allows cross-domain cookies in production
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in milliseconds
    path: '/', // Accessible across the entire API
  };
}

export function getClearCookieOptions() {
  const isProduction = process.env.NODE_ENV === 'production';

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
  };
}
