/**
 * Sends a plain-text verification email using the Brevo transactional HTTP API.
 * Uses Node's built-in fetch with a 10-second timeout.
 * Logs why a send failed, but never logs the API key or verification code.
 */
async function sendVerificationEmail(toEmail, code, purpose = 'verification') {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const senderEmail = process.env.EMAIL_FROM?.trim();

  if (!apiKey || !senderEmail) {
    console.error(
      `[email] Not configured: BREVO_API_KEY ${apiKey ? 'set' : 'MISSING'}, EMAIL_FROM ${senderEmail ? 'set' : 'MISSING'}`
    );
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
        subject: `Your CampusNear ${purpose} code`,
        textContent:
          `Your CampusNear ${purpose} code is: ${code}\n\n` +
          'This code expires in 10 minutes.\n\n' +
          'If you did not request this code, you can safely ignore this email.',
      }),
      signal: controller.signal,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      console.error(
        `[email] Brevo rejected the request: HTTP ${response.status} ${data.code || ''} - ${data.message || 'no details'}`
      );
      throw new Error('Unable to send verification email.');
    }

    console.log(`[email] Brevo accepted the message. messageId=${data.messageId || 'unknown'}`);
  } catch (error) {
    // HTTP rejections are already logged above; this covers timeouts and network errors
    if (error.message !== 'Unable to send verification email.') {
      console.error(`[email] Request to Brevo failed: ${error.name} - ${error.message}`);
    }
    // The caller only ever receives a generic error
    throw new Error('Unable to send verification email.');
  } finally {
    clearTimeout(timeoutId);
  }
}

export default sendVerificationEmail;