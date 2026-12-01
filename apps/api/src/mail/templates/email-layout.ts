import type { SendEmailInput } from '../interfaces/send-email.interface';

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export function renderEmail(input: SendEmailInput): string {
  const paragraphs = input.paragraphs.map((text) => `<p style="margin:0 0 14px;line-height:1.55">${escapeHtml(text)}</p>`).join('');
  const action = input.actionUrl
    ? `<p style="margin:22px 0"><a href="${escapeHtml(input.actionUrl)}" style="background:#1a52e8;color:#fff;padding:13px 22px;border-radius:12px;text-decoration:none;font-weight:700;display:inline-block">${escapeHtml(input.actionLabel ?? 'Open')}</a></p>`
    : '';
  return `<!doctype html><html><body style="margin:0;background:#f5f7fc;font-family:'Plus Jakarta Sans','Segoe UI',Helvetica,Arial,sans-serif;color:#0b1b4a">
<div style="max-width:520px;margin:0 auto;padding:28px 18px"><div style="background:#fff;border:1px solid #dde3f2;border-radius:18px;padding:28px">
<p style="margin:0 0 18px;font-weight:800;font-size:18px;letter-spacing:-.02em;color:#0b1b4a">GrowthPlug <span style="color:#7a1fb8">Care</span></p>
<h1 style="font-size:21px;font-weight:800;letter-spacing:-.02em;margin:0 0 14px">${escapeHtml(input.heading)}</h1>${paragraphs}${action}
</div><p style="font-size:12px;color:#55608a;text-align:center">Enabling New Possibilities</p></div></body></html>`;
}
