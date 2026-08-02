const ALLOWED_TAGS = new Set([
  'svg', 'g', 'defs', 'title', 'desc', 'path', 'circle', 'ellipse', 'rect',
  'line', 'polyline', 'polygon', 'linearGradient', 'radialGradient', 'stop',
  'clipPath', 'mask', 'filter', 'feGaussianBlur', 'feOffset', 'feBlend',
  'feColorMatrix', 'feComponentTransfer', 'feFuncA', 'feFuncR', 'feFuncG',
  'feFuncB', 'use',
]);

const BLOCKED_PATTERNS = [
  /<\s*script\b/i,
  /<\s*foreignObject\b/i,
  /<\s*(?:image|audio|video|iframe|object|embed)\b/i,
  /\bon[a-z]+\s*=/i,
  /\b(?:href|xlink:href)\s*=\s*["']\s*(?!#)/i,
  /\b(?:src|data)\s*=/i,
  /(?:javascript|vbscript|data)\s*:/i,
  /<!DOCTYPE/i,
  /<!ENTITY/i,
  /<\?xml-stylesheet/i,
];

export class SvgValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'SvgValidationError';
  }
}

export function validateSvg(source, options = {}) {
  const svg = String(source ?? '').trim();
  const maxBytes = options.maxBytes ?? 1_000_000;
  const maxElements = options.maxElements ?? 800;
  if (!svg) throw new SvgValidationError('SVG 内容为空');
  if (Buffer.byteLength(svg, 'utf8') > maxBytes) throw new SvgValidationError(`SVG 超过 ${maxBytes} 字节限制`);
  if (!/^<svg\b/i.test(svg) || !/<\/svg>\s*$/i.test(svg)) throw new SvgValidationError('必须是完整的 <svg> 文档');
  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(svg)) throw new SvgValidationError(`SVG 包含不安全内容：${pattern.source}`);
  }

  const tags = [...svg.matchAll(/<\/?\s*([A-Za-z][\w:.-]*)\b/g)].map((match) => match[1]);
  if (tags.length > maxElements * 2 + 2) throw new SvgValidationError(`SVG 元素数量超过 ${maxElements}`);
  for (const tag of tags) {
    const plain = tag.includes(':') ? tag.split(':').at(-1) : tag;
    if (!ALLOWED_TAGS.has(plain)) throw new SvgValidationError(`不允许的 SVG 元素：<${tag}>`);
  }
  const viewBox = svg.match(/\bviewBox\s*=\s*["']([^"']+)["']/i)?.[1];
  if (!viewBox || !/^\s*-?\d+(?:\.\d+)?\s+-?\d+(?:\.\d+)?\s+\d+(?:\.\d+)?\s+\d+(?:\.\d+)?\s*$/.test(viewBox)) {
    throw new SvgValidationError('SVG 必须包含有效 viewBox');
  }
  return { svg, viewBox, bytes: Buffer.byteLength(svg, 'utf8'), elements: Math.ceil((tags.length - 2) / 2) };
}

export function normalizeSvg(source) {
  const validated = validateSvg(source);
  return validated.svg
    .replace(/<\?xml[^>]*>/gi, '')
    .replace(/<!--([\s\S]*?)-->/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/>\s+</g, '><')
    .trim();
}

export function extractPalette(svg) {
  const colors = new Set();
  for (const match of String(svg).matchAll(/(?:fill|stroke)\s*=\s*["'](#[0-9a-f]{3,8}|rgba?\([^"']+\))["']/gi)) {
    const value = match[1].toLowerCase();
    if (value !== 'none') colors.add(value);
  }
  return [...colors].slice(0, 24);
}
