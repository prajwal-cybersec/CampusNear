// Configures secure cookies that adapt automatically between local development and production.
// With Vercel proxying /api/* to the Render backend, cookies are first-party on the frontend domain,
// so sameSite: 'lax' works reliably across Safari, Chrome, and mobile browsers.

export function getAuthCookieOptions() {
  const isProduction = process.env.NODE_ENV === 'production';

  return {
    httpOnly: true, // Prevents client-side JavaScript from reading the cookie
    secure: isProduction, // HTTPS required in production
    sameSite: 'lax', // First-party cookie via Vercel /api proxy
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in milliseconds
    path: '/', // Accessible across the entire API
  };
}

export function getClearCookieOptions() {
  const isProduction = process.env.NODE_ENV === 'production';

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
  };
}
