/**
 * Sends a plain-text verification email using the Brevo transactional HTTP API.
 * Uses Node's built-in fetch with a 10-second timeout.
 * Never logs or exposes the API key, verification code, or raw provider response.
 */
async function sendVerificationEmail(toEmail, code) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.EMAIL_FROM;

  if (!apiKey || !senderEmail) {
    throw new Error('Unable to send verification email.');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        sender: {
          name: 'CampusNear',
          email: senderEmail,
        },
        to: [{ email: toEmail }],
        subject: 'Your CampusNear verification code',
        textContent:
          `Your CampusNear verification code is: ${code}\n\n` +
          'This code expires in 10 minutes.\n\n' +
          'If you did not request this code, you can safely ignore this email.',
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error('Unable to send verification email.');
    }
  } catch {
    // Always throw a generic error that never contains the API key or verification code
    throw new Error('Unable to send verification email.');
  } finally {
    clearTimeout(timeoutId);
  }
}

export default sendVerificationEmail;
