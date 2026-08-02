export const SCENE_BREAKPOINTS = [1200, 390, 320];

export function sceneClassName(name = 'decoration') {
  const slug = String(name).normalize('NFKD').toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-')
    .replace(/^-|-$/g, '').slice(0, 48) || 'decoration';
  return `svg-atelier-${slug}`;
}

function placementState(placement, width) {
  return placement.breakpoints?.[String(width)] ?? placement.breakpoints?.['1200'] ?? {
    x: 24, y: 24, width: 80, rotation: 0, opacity: 1, zIndex: 2,
  };
}

function cssRules(selector, state, indent = '  ') {
  return [
    `${indent}left: ${Math.round(state.x)}px;`,
    `${indent}top: ${Math.round(state.y)}px;`,
    `${indent}width: ${Math.round(state.width)}px;`,
    `${indent}transform: rotate(${Number(state.rotation) || 0}deg);`,
    `${indent}opacity: ${Number(state.opacity ?? 1).toFixed(2).replace(/0+$/, '').replace(/\.$/, '')};`,
    `${indent}z-index: ${Math.round(state.zIndex ?? 2)};`,
  ].join('\n');
}

function responsiveCss(className, placement, format) {
  const selector = `.${className}`;
  const base = placementState(placement, 1200);
  const formatRule = format === 'background'
    ? '  aspect-ratio: 1;\n  background: var(--svg-atelier-source) center / contain no-repeat;'
    : format === 'inline'
      ? '  aspect-ratio: 1;\n  display: block;'
      : '  height: auto;';
  const chunks = [
    `.svg-atelier-host {\n  position: relative;\n}`,
    `${selector} {\n  position: absolute;\n  pointer-events: none;\n  user-select: none;\n${formatRule}\n${cssRules(selector, base)}\n}`,
  ];
  if (format === 'inline') chunks.push(`${selector} > svg {\n  display: block;\n  width: 100%;\n  height: 100%;\n}`);
  for (const width of [390, 320]) {
    const value = placementState(placement, width);
    chunks.push(`@media (max-width: ${width}px) {\n  ${selector} {\n${cssRules(selector, value, '    ')}\n  }\n}`);
  }
  return chunks.join('\n\n');
}

export function generatePlacementCode(placement, options = {}) {
  if (!placement?.svg) throw new Error('请选择一个试摆贴纸');
  const format = options.format ?? 'img';
  const className = sceneClassName(placement.name);
  const path = options.assetPath || `./assets/${className.replace(/^svg-atelier-/, '')}.svg`;
  let html;
  if (format === 'background') {
    html = `<span class="${className}" aria-hidden="true"></span>`;
  } else if (format === 'inline') {
    html = `<span class="${className}" aria-hidden="true">\n  ${placement.svg}\n</span>`;
  } else {
    html = `<img class="${className}" src="${path}" alt="" aria-hidden="true">`;
  }
  let css = responsiveCss(className, placement, format);
  if (format === 'background') css = `:root {\n  --svg-atelier-source: url("${path}");\n}\n\n${css}`;
  return { html, css, combined: `<!-- 把宿主元素加上 class="svg-atelier-host" -->\n${html}\n\n<style>\n${css}\n</style>` };
}
