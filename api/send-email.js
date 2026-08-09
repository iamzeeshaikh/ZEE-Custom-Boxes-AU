import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

function formatFieldName(key) {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, s => s.toUpperCase())
    .trim();
}

// Every quote must reach the sales inbox plus these two mailboxes, whatever
// SMTP_TO happens to be set to in the Vercel project.
const ALWAYS_NOTIFY = ['shanimazhar82@gmail.com', 'customforms24@gmail.com'];

function buildRecipients() {
  const configured = (process.env.SMTP_TO || '').split(/[,;\s]+/);
  const seen = new Set();
  return [...configured, ...ALWAYS_NOTIFY]
    .map(a => a.trim())
    .filter(a => a && a.includes('@'))
    .filter(a => {
      const key = a.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];

// Turns the browser's base64 payload into nodemailer attachments. Images also
// get a Content-ID so the artwork can be previewed inside the email body.
function buildAttachments(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(a => a && typeof a.data === 'string' && a.data.length)
    .slice(0, 10)
    .map((a, i) => {
      const filename = String(a.filename || `artwork-${i + 1}`).replace(/[\r\n"]/g, '').slice(0, 120);
      const isImage = IMAGE_TYPES.includes(a.type);
      return {
        filename,
        content: Buffer.from(a.data, 'base64'),
        contentType: a.type || 'application/octet-stream',
        ...(isImage ? { cid: `artwork${i}@zeecustomboxes` } : {}),
      };
    });
}

function buildAttachmentHtml(attachments) {
  if (!attachments.length) return '';

  const previews = attachments
    .filter(a => a.cid)
    .map(a => `
      <div style="margin-top:16px;">
        <div style="font-size:12px;color:#6b7280;margin-bottom:6px;">${a.filename}</div>
        <img src="cid:${a.cid}" alt="${a.filename}" style="max-width:100%;border-radius:8px;border:1px solid #e5e7eb;" />
      </div>`)
    .join('');

  const list = attachments
    .map(a => `<li style="margin-bottom:4px;">${a.filename}</li>`)
    .join('');

  return `
    <div style="margin-top:28px;padding-top:20px;border-top:1px solid #e5e7eb;">
      <h3 style="margin:0 0 10px;font-size:15px;color:#1a3a5c;">Artwork attached (${attachments.length})</h3>
      <ul style="margin:0;padding-left:20px;font-size:13px;color:#374151;">${list}</ul>
      ${previews}
    </div>`;
}

function buildEmailHtml(formName, fields, attachments = []) {
  const rows = Object.entries(fields)
    .filter(([key]) => !key.startsWith('_'))
    .map(([key, value]) => `
      <tr>
        <td style="padding:10px 14px;font-weight:600;color:#1a3a5c;background:#f8f9fa;border:1px solid #e5e7eb;width:35%;vertical-align:top;">${formatFieldName(key)}</td>
        <td style="padding:10px 14px;color:#374151;border:1px solid #e5e7eb;vertical-align:top;">${value || '—'}</td>
      </tr>`)
    .join('');

  return `
    <!DOCTYPE html>
    <html>
    <body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f3f4f6;">
      <div style="max-width:640px;margin:32px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,0.08);">
        <div style="background:linear-gradient(135deg,#0d2035,#1a3a5c);padding:32px 36px;">
          <div style="font-size:22px;font-weight:700;color:#c9a84c;letter-spacing:0.02em;">ZEE Custom Boxes AU</div>
          <div style="font-size:14px;color:rgba(255,255,255,0.65);margin-top:4px;">New Form Submission</div>
        </div>
        <div style="padding:28px 36px;">
          <h2 style="margin:0 0 6px;font-size:18px;color:#1a3a5c;">${formName}</h2>
          <p style="margin:0 0 24px;font-size:13px;color:#6b7280;">Submitted on ${new Date().toLocaleString('en-AU', { timeZone: 'Australia/Sydney', dateStyle: 'long', timeStyle: 'short' })} AEST</p>
          <table style="width:100%;border-collapse:collapse;font-size:14px;">${rows}</table>
          ${buildAttachmentHtml(attachments)}
        </div>
        <div style="background:#f8f9fa;border-top:1px solid #e5e7eb;padding:18px 36px;text-align:center;">
          <p style="margin:0;font-size:12px;color:#9ca3af;">This email was sent automatically from zeecustomboxes.com.au</p>
        </div>
      </div>
    </body>
    </html>`;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const data = req.body;

  if (!data || typeof data !== 'object') {
    return res.status(400).json({ error: 'Invalid request body' });
  }

  const formName = data._formName || 'Website Enquiry';

  // Sending as the authenticated mailbox keeps the DKIM signature aligned with
  // the From domain, so Gmail stops appending "via <other domain>".
  const fromName = process.env.SMTP_FROM_NAME || 'ZEE Custom Boxes AU';
  const fromEmail = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER;
  const from = `"${fromName}" <${fromEmail}>`;
  const replyTo = data.email || data.Email || fromEmail;

  const attachments = buildAttachments(data._attachments);

  try {
    await transporter.sendMail({
      from,
      to: buildRecipients(),
      replyTo,
      subject: `New ${formName} — ZEE Custom Boxes AU`,
      html: buildEmailHtml(formName, data, attachments),
      attachments,
    });

    // Send auto-reply to customer if they provided an email
    if (replyTo && replyTo !== fromEmail) {
      const customerName = data.firstName || data.name || 'there';
      await transporter.sendMail({
        from,
        to: replyTo,
        subject: `We received your enquiry — ZEE Custom Boxes AU`,
        html: `
          <!DOCTYPE html>
          <html>
          <body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f3f4f6;">
            <div style="max-width:600px;margin:32px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,0.08);">
              <div style="background:linear-gradient(135deg,#0d2035,#1a3a5c);padding:32px 36px;">
                <div style="font-size:22px;font-weight:700;color:#c9a84c;">ZEE Custom Boxes AU</div>
                <div style="font-size:14px;color:rgba(255,255,255,0.65);margin-top:4px;">Premium Custom Packaging Australia</div>
              </div>
              <div style="padding:32px 36px;">
                <h2 style="margin:0 0 16px;color:#1a3a5c;font-size:20px;">Thanks, ${customerName}!</h2>
                <p style="color:#374151;line-height:1.7;margin:0 0 16px;">We've received your enquiry and our team will get back to you within <strong>24 business hours</strong>.</p>
                <p style="color:#374151;line-height:1.7;margin:0 0 24px;">In the meantime, feel free to browse our full range of custom packaging at <a href="https://zeecustomboxes.com.au" style="color:#1a3a5c;font-weight:600;">zeecustomboxes.com.au</a>.</p>
                <div style="background:#f8f9fa;border-radius:8px;padding:20px 24px;border-left:4px solid #c9a84c;">
                  <p style="margin:0 0 8px;font-size:13px;font-weight:700;color:#1a3a5c;text-transform:uppercase;letter-spacing:0.08em;">Contact Us Directly</p>
                  <p style="margin:0 0 4px;font-size:14px;color:#374151;">📞 <a href="tel:+61488860926" style="color:#1a3a5c;">+61 488 860 926</a></p>
                  <p style="margin:0;font-size:14px;color:#374151;">✉️ <a href="mailto:info@zeecustomboxes.com.au" style="color:#1a3a5c;">info@zeecustomboxes.com.au</a></p>
                </div>
              </div>
              <div style="background:#f8f9fa;border-top:1px solid #e5e7eb;padding:18px 36px;text-align:center;">
                <p style="margin:0;font-size:12px;color:#9ca3af;">903/50 Clarence St, Sydney NSW 2000, Australia</p>
              </div>
            </div>
          </body>
          </html>`,
      });
    }

    return res.status(200).json({ success: true });
  } catch (err) {
    console.error('SMTP error:', err);
    return res.status(500).json({ error: 'Failed to send email' });
  }
}
