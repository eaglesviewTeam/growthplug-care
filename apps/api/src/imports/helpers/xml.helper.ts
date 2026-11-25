/**
 * A very small XML reader for the few spreadsheet parts the importer needs. It handles tags, attributes, text,
 * the five named entities and numeric character references. It refuses a DOCTYPE or entity declaration, which
 * is how entity-expansion and external-entity attacks are written, and it never fetches or evaluates anything.
 */
export interface XmlTag {
  /** Name without a namespace prefix, for example `row` for `x:row`. */
  name: string;
  attributes: Record<string, string>;
  /** True for `<c/>` and for closing tags `</c>` (with `closing`). */
  selfClosing: boolean;
  closing: boolean;
}

export type XmlToken = { kind: 'open'; tag: XmlTag } | { kind: 'close'; tag: XmlTag } | { kind: 'text'; text: string };

export class XmlReadError extends Error {}

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

export function decodeEntities(text: string): string {
  if (!text.includes('&')) return text;
  return text.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    }
    return NAMED[body] ?? whole;
  });
}

const stripPrefix = (name: string) => name.slice(name.indexOf(':') + 1);

function parseAttributes(source: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  const pattern = /([^\s=/]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  for (let match = pattern.exec(source); match; match = pattern.exec(source)) attributes[stripPrefix(match[1])] = decodeEntities(match[2] ?? match[3] ?? '');
  return attributes;
}

/** Walks the document in order, calling `visit` for every tag and every run of text. */
export function walkXml(xml: string, visit: (token: XmlToken) => void): void {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new XmlReadError('This file contains parts that are not allowed.');
  let position = 0;
  while (position < xml.length) {
    const open = xml.indexOf('<', position);
    if (open === -1) {
      visit({ kind: 'text', text: decodeEntities(xml.slice(position)) });
      return;
    }
    if (open > position) visit({ kind: 'text', text: decodeEntities(xml.slice(position, open)) });
    if (xml.startsWith('<!--', open)) {
      const endComment = xml.indexOf('-->', open + 4);
      if (endComment === -1) throw new XmlReadError('The file is damaged.');
      position = endComment + 3;
      continue;
    }
    if (xml.startsWith('<![CDATA[', open)) {
      const endData = xml.indexOf(']]>', open + 9);
      if (endData === -1) throw new XmlReadError('The file is damaged.');
      visit({ kind: 'text', text: xml.slice(open + 9, endData) });
      position = endData + 3;
      continue;
    }
    if (xml.startsWith('<?', open)) {
      const endInstruction = xml.indexOf('?>', open + 2);
      if (endInstruction === -1) throw new XmlReadError('The file is damaged.');
      position = endInstruction + 2;
      continue;
    }
    const close = xml.indexOf('>', open + 1);
    if (close === -1) throw new XmlReadError('The file is damaged.');
    let body = xml.slice(open + 1, close);
    position = close + 1;
    if (body[0] === '/') {
      visit({ kind: 'close', tag: { name: stripPrefix(body.slice(1).trim()), attributes: {}, selfClosing: false, closing: true } });
      continue;
    }
    const selfClosing = body.endsWith('/');
    if (selfClosing) body = body.slice(0, -1);
    const nameEnd = body.search(/\s/);
    const rawName = nameEnd === -1 ? body : body.slice(0, nameEnd);
    const tag: XmlTag = { name: stripPrefix(rawName), attributes: nameEnd === -1 ? {} : parseAttributes(body.slice(nameEnd)), selfClosing, closing: false };
    visit({ kind: 'open', tag });
    if (selfClosing) visit({ kind: 'close', tag: { ...tag, closing: true } });
  }
}
