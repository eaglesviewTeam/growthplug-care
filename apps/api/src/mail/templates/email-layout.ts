import type { SendEmailInput } from '../interfaces/send-email.interface';

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export function renderEmail(input: SendEmailInput): string {
  const paragraphs = input.paragraphs.map((text) => `<p style="margin:0 0 14px;line-height:1.55">${escapeHtml(text)}</p>`).join('');
  const action = input.actionUrl
    ? `<p style="margin:22px 0"><a href="${escapeHtml(input.actionUrl)}" style="background:#1f8a70;color:#fff;padding:13px 22px;border-radius:12px;text-decoration:none;font-weight:600;display:inline-block">${escapeHtml(input.actionLabel ?? 'Open')}</a></p>`
    : '';
  return `<!doctype html><html><body style="margin:0;background:#f7f4ee;font-family:Segoe UI,Arial,sans-serif;color:#22313a">
<div style="max-width:520px;margin:0 auto;padding:28px 18px"><div style="background:#fff;border:1px solid #e6e0d4;border-radius:18px;padding:28px">
<p style="margin:0 0 18px;font-weight:700;font-size:17px;color:#1f8a70">GrowthPlug Care</p>
<h1 style="font-size:21px;margin:0 0 14px">${escapeHtml(input.heading)}</h1>${paragraphs}${action}
</div><p style="font-size:12px;color:#66757f;text-align:center">Every Operation. Every Standard. Every Day.</p></div></body></html>`;
}
