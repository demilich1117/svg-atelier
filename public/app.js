import { generatePlacementCode } from './scene-code.mjs';

const SAMPLE_SVG = `<svg viewBox="0 0 320 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="草莓云朵"><defs><linearGradient id="cloud" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf8"/><stop offset="1" stop-color="#f2e8dd"/></linearGradient></defs><g data-layer-id="shadow" data-layer-name="贴纸阴影" opacity=".16"><ellipse cx="160" cy="274" rx="92" ry="18" fill="#665e59"/></g><g data-layer-id="cloud" data-layer-name="云朵"><path d="M77 231c-33 0-53-18-53-44 0-23 17-41 41-44 5-38 34-65 72-65 30 0 55 17 67 43 8-5 18-8 28-8 31 0 56 25 56 56 0 34-26 62-64 62H77z" fill="url(#cloud)" stroke="#2e2927" stroke-width="8" stroke-linejoin="round"/></g><g data-layer-id="face" data-layer-name="表情" fill="#2e2927"><ellipse cx="118" cy="181" rx="8" ry="11"/><ellipse cx="203" cy="181" rx="8" ry="11"/><path d="M143 201c10 12 25 12 35 0" fill="none" stroke="#2e2927" stroke-width="7" stroke-linecap="round"/><ellipse cx="91" cy="202" rx="17" ry="9" fill="#e96f78" opacity=".38"/><ellipse cx="230" cy="202" rx="17" ry="9" fill="#e96f78" opacity=".38"/></g><g data-layer-id="strawberry" data-layer-name="草莓"><path d="M160 112c-31-8-51-27-48-50 27-4 43 4 48 20 8-17 26-24 48-17-2 22-19 40-48 47z" fill="#87cdb9" stroke="#2e2927" stroke-width="7" stroke-linejoin="round"/><path d="M119 111c0-28 18-48 41-48s41 20 41 48c0 36-25 63-41 76-16-13-41-40-41-76z" fill="#e96f78" stroke="#2e2927" stroke-width="8"/><g fill="#efd27c"><ellipse cx="143" cy="110" rx="4" ry="7"/><ellipse cx="177" cy="108" rx="4" ry="7"/><ellipse cx="160" cy="137" rx="4" ry="7"/></g></g></svg>`;

const DEMO_SCENE_HTML = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;min-height:100vh;padding:48px 24px;background:#f6efe6;color:#302b29;font:14px/1.5 system-ui,sans-serif}.demo-shell{max-width:920px;margin:auto}.demo-note{margin:0 0 18px;color:#948980;font-size:12px}.statusbar{position:relative;display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:14px;min-height:94px;padding:16px 20px;border:1px solid rgba(55,42,36,.1);border-radius:18px;background:#fffaf4;box-shadow:0 14px 38px rgba(62,45,36,.09)}.avatar{display:grid;place-items:center;width:58px;height:58px;border-radius:17px;background:#87cdb9;color:#fff;font-size:24px}.copy b,.copy span{display:block}.copy b{font:600 18px Georgia,serif}.copy span{margin-top:5px;color:#8f837a;font-size:11px}.meters{display:flex;gap:8px}.pill{padding:7px 10px;border-radius:99px;background:#eee4d7;color:#675f5a;font-size:11px}.content{display:grid;grid-template-columns:1.2fr .8fr;gap:18px;margin-top:18px}.card{min-height:180px;padding:20px;border-radius:16px;background:rgba(255,250,244,.72)}@media(max-width:390px){body{padding:24px 12px}.statusbar{grid-template-columns:auto 1fr;padding:13px}.meters{grid-column:1/-1}.content{grid-template-columns:1fr}.pill{font-size:10px}.copy b{font-size:16px}}@media(max-width:320px){body{padding:18px 8px}.statusbar{gap:9px}.avatar{width:48px;height:48px}.meters{gap:4px}.pill{padding:6px 7px}}</style></head><body><main class="demo-shell"><p class="demo-note">SVG Atelier · 响应式状态栏试摆纸样</p><section class="statusbar"><div class="avatar">芽</div><div class="copy"><b>莓果旅店</b><span>傍晚 · 二楼休息室</span></div><div class="meters"><span class="pill">心情 82</span><span class="pill">体力 64</span></div></section><section class="content"><div class="card">角色状态与近期事件</div><div class="card">随身物品</div></section></main></body></html>`;

const $ = (selector) => document.querySelector(selector);
const API_KEY_SESSION = 'svg-atelier-api-keys-v1';

function readSessionApiKeys() {
  try { return JSON.parse(sessionStorage.getItem(API_KEY_SESSION) || '{}'); }
  catch { return {}; }
}

const state = { assets: [], current: { id: null, name: '草莓云朵', tags: ['贴纸', '示例'], svg: SAMPLE_SVG, transforms: { scale: 1, rotation: 0, opacity: 1 } }, providers: [], apiKeys: readSessionApiKeys(), modelLists: {}, reference: '', zoom: 1, dirty: false };
let toastTimer;
let validationTimer;

function toast(message, level = 'info') {
  clearTimeout(toastTimer);
  const node = $('#toast');
  node.textContent = message;
  node.className = `toast show ${level}`;
  toastTimer = setTimeout(() => node.className = 'toast', 3200);
}

async function api(path, options = {}) {
  const response = await fetch(path, { headers: { 'content-type': 'application/json', ...(options.headers ?? {}) }, ...options });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? `请求失败 ${response.status}`);
  return data;
}

function previewDocument(svg) {
  return `<!doctype html><meta charset="utf-8"><style>html,body{width:100%;height:100%;margin:0;background:transparent;overflow:hidden}body{display:grid;place-items:center}svg{display:block;width:100%;height:100%;max-width:100%;max-height:100%}</style>${svg}`;
}

function renderPreview() {
  $('#svg-preview').srcdoc = previewDocument(state.current.svg);
  const { scale = 1, rotation = 0, opacity = 1 } = state.current.transforms ?? {};
  $('#preview-wrap').style.transform = `scale(${scale * state.zoom}) rotate(${rotation}deg)`;
  $('#preview-wrap').style.opacity = opacity;
  $('#zoom-output').textContent = `${Math.round(state.zoom * 100)}%`;
  $('#scale').value = scale;
  $('#rotation').value = rotation;
  $('#opacity').value = opacity;
  $('#scale-value').textContent = `${Math.round(scale * 100)}%`;
  $('#rotation-value').textContent = `${rotation}°`;
  $('#opacity-value').textContent = `${Math.round(opacity * 100)}%`;
  $('#artboard-size').textContent = state.current.svg.match(/viewBox=["']([^"']+)/i)?.[1] ?? '无 viewBox';
  renderPalette();
}

function readPalette() {
  return [...new Set([...state.current.svg.matchAll(/(?:fill|stroke)=["'](#[0-9a-f]{3,8})["']/gi)].map((match) => match[1].toLowerCase()))].slice(0, 18);
}

function renderPalette() {
  const palette = $('#palette');
  palette.replaceChildren();
  readPalette().forEach((color) => {
    const label = document.createElement('label');
    label.className = 'color-dot';
    label.style.background = color;
    label.title = color;
    const input = document.createElement('input');
    input.type = 'color';
    input.value = color.length === 4 ? `#${[...color.slice(1)].map((c) => c + c).join('')}` : color.slice(0, 7);
    input.addEventListener('input', () => {
      state.current.svg = state.current.svg.replaceAll(color, input.value);
      label.style.background = input.value;
      markDirty(); renderPreview();
    });
    label.append(input); palette.append(label);
  });
}

function renderLibrary() {
  const query = $('#search').value.trim().toLowerCase();
  const items = state.assets.filter((asset) => `${asset.name} ${(asset.tags ?? []).join(' ')}`.toLowerCase().includes(query));
  const list = $('#asset-list');
  list.replaceChildren();
  if (!items.length) {
    const empty = document.createElement('div'); empty.className = 'empty-library';
    empty.textContent = state.assets.length ? '没有匹配的素材' : '素材抽屉还是空的\n保存当前草稿作为第一张贴纸吧';
    list.append(empty); return;
  }
  items.forEach((asset) => {
    const button = document.createElement('button');
    button.className = `asset-card${asset.id === state.current.id ? ' active' : ''}`;
    const thumb = document.createElement('span'); thumb.className = 'asset-thumb'; thumb.innerHTML = asset.svg;
    const meta = document.createElement('span'); meta.className = 'asset-meta';
    const name = document.createElement('b'); name.textContent = asset.name;
    const tags = document.createElement('small'); tags.textContent = (asset.tags ?? []).join(' · ') || '未分类';
    meta.append(name, tags); button.append(thumb, meta);
    button.addEventListener('click', () => loadAsset(asset));
    list.append(button);
  });
}

function markDirty() {
  state.dirty = true;
  $('#save-state').textContent = '尚未保存';
  $('#save-state').style.setProperty('--state-color', '#efd27c');
}

function syncFields() {
  $('#asset-name').value = state.current.name;
  $('#tags-input').value = (state.current.tags ?? []).join(', ');
  renderPreview(); renderLibrary();
}

function loadAsset(asset) {
  state.current = structuredClone(asset); state.dirty = false;
  $('#save-state').textContent = '已保存';
  syncFields();
}

function newAsset() {
  state.current = { id: null, name: '未命名素材', tags: [], svg: SAMPLE_SVG, transforms: { scale: 1, rotation: 0, opacity: 1 } };
  state.reference = ''; $('#reference-image').hidden = true; $('#reference-button').hidden = false;
  markDirty(); syncFields(); $('#asset-name').select();
}

async function loadInitial() {
  const [assets, providers, status] = await Promise.all([api('/api/assets'), api('/api/providers'), api('/api/status')]);
  state.assets = assets; state.providers = providers;
  $('#library-status').textContent = `${assets.length} 个素材 · 本地`;
  const select = $('#provider-select');
  providers.forEach((provider) => {
    const option = document.createElement('option'); option.value = provider.id;
    option.textContent = `${provider.label}${provider.configured ? ' · 已配置' : ''}`;
    select.append(option);
  });
  select.value = providers.find((provider) => provider.configured)?.id ?? 'openai';
  updateProviderFields(); renderLibrary(); renderPreview();
  console.info('SVG Atelier', status);
}

function updateProviderFields() {
  const provider = state.providers.find((item) => item.id === $('#provider-select').value);
  if (!provider) return;
  $('#model-input').value = provider.model;
  $('#base-url-input').value = provider.baseUrl;
  $('#api-key-input').value = state.apiKeys[provider.id] ?? '';
  $('#api-key-input').placeholder = provider.configured ? `已配置 ${provider.envKey}，可留空` : '在当前标签页中使用';
  renderModelOptions(provider.id);
  updateProviderHelp(provider);
}

function persistApiKey() {
  const providerId = $('#provider-select').value;
  const value = $('#api-key-input').value.trim();
  if (value) state.apiKeys[providerId] = value;
  else delete state.apiKeys[providerId];
  try { sessionStorage.setItem(API_KEY_SESSION, JSON.stringify(state.apiKeys)); } catch {}
  updateProviderHelp(state.providers.find((item) => item.id === providerId));
}

function updateProviderHelp(provider, message = '') {
  if (!provider) return;
  const source = state.apiKeys[provider.id]
    ? 'API Key 已保存在当前标签页'
    : provider.configured ? `使用本机环境变量 ${provider.envKey}` : '请填写 API Key；关闭标签页后自动清除';
  $('#provider-help').textContent = `${message || source}${provider.experimentalVision ? ' · 图片输入为实验性' : ''}`;
}

function renderModelOptions(providerId) {
  const list = $('#model-options');
  list.replaceChildren();
  (state.modelLists[providerId] ?? []).forEach((model) => {
    const option = document.createElement('option');
    option.value = model;
    list.append(option);
  });
}

async function discoverAvailableModels({ quiet = false } = {}) {
  const provider = state.providers.find((item) => item.id === $('#provider-select').value);
  if (!provider) return;
  persistApiKey();
  if (!state.apiKeys[provider.id] && !provider.configured) {
    if (!quiet) toast('请先填写 API Key', 'error');
    return updateProviderHelp(provider, '填写 API Key 后即可获取模型');
  }
  const button = $('#discover-models');
  button.disabled = true; button.dataset.state = 'loading'; button.textContent = '探测中';
  try {
    const { models } = await api('/api/models', { method: 'POST', body: JSON.stringify({
      provider: provider.id,
      baseUrl: $('#base-url-input').value.trim(),
      apiKey: state.apiKeys[provider.id] || undefined,
    }) });
    state.modelLists[provider.id] = models;
    renderModelOptions(provider.id);
    if (models.length && !models.includes($('#model-input').value.trim())) $('#model-input').value = models[0];
    button.dataset.state = 'success'; button.textContent = `${models.length} 个`;
    updateProviderHelp(provider, models.length ? `已获取 ${models.length} 个可用模型，可输入搜索` : '接口没有返回可用模型');
    if (!quiet) toast(models.length ? `已获取 ${models.length} 个模型` : '接口没有返回模型', models.length ? 'info' : 'error');
  } catch (error) {
    button.dataset.state = 'error'; button.textContent = '重试';
    updateProviderHelp(provider, `模型获取失败：${error.message}`);
    if (!quiet) toast(error.message, 'error');
  } finally { button.disabled = false; }
}

async function saveCurrent() {
  try {
    const payload = { ...state.current, name: $('#asset-name').value, tags: $('#tags-input').value.split(/[,，]/).map((tag) => tag.trim()).filter(Boolean) };
    const saved = await api('/api/assets', { method: 'POST', body: JSON.stringify(payload) });
    state.current = saved; state.dirty = false;
    state.assets = [saved, ...state.assets.filter((asset) => asset.id !== saved.id)];
    $('#save-state').textContent = '已保存'; $('#library-status').textContent = `${state.assets.length} 个素材 · 本地`;
    syncFields(); toast('素材与版本已保存');
  } catch (error) { toast(error.message, 'error'); }
}

async function generate() {
  if (!state.reference && !state.current.svg) return toast('请先添加参考图或当前 SVG', 'error');
  const button = $('#generate-button'); button.disabled = true; button.textContent = '正在雕刻 SVG…';
  try {
    const generated = await api('/api/generate', { method: 'POST', body: JSON.stringify({
      provider: $('#provider-select').value,
      apiKey: $('#api-key-input').value.trim() || undefined,
      model: $('#model-input').value,
      baseUrl: $('#base-url-input').value,
      prompt: $('#prompt-input').value,
      imageDataUrl: state.reference || undefined,
      currentSvg: state.reference ? undefined : state.current.svg,
    }) });
    state.current = { id: null, name: generated.name, tags: generated.tags, svg: generated.svg, transforms: { scale: 1, rotation: 0, opacity: 1 }, provider: generated.provider };
    markDirty(); syncFields(); toast('AI 草稿已生成，请微调后保存');
  } catch (error) { toast(error.message, 'error'); }
  finally { button.disabled = false; button.innerHTML = '<span>✦</span> 根据参考图生成'; }
}

function download(name, content, type) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content], { type })); link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 500);
}

const scene = {
  width: 1200,
  heights: { 1200: 720, 390: 720, 320: 640 },
  scale: 1,
  placements: [],
  selectedId: null,
  format: 'img',
  source: { type: 'demo', label: '内置状态栏示例' },
};

function sceneSelected() {
  return scene.placements.find((item) => item.id === scene.selectedId) ?? null;
}

function scenePlacementState(placement, width = scene.width) {
  const key = String(width);
  if (!placement.breakpoints[key]) {
    const base = placement.breakpoints['1200'];
    const ratio = width / 1200;
    placement.breakpoints[key] = {
      ...base,
      x: Math.round(base.x * ratio),
      y: Math.round(base.y),
      width: Math.max(40, Math.round(base.width * Math.min(1, ratio * 1.35))),
    };
  }
  return placement.breakpoints[key];
}

function svgDataUrl(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function fitScene() {
  const host = $('#scene-viewport-host');
  if (!host?.clientWidth) return;
  const height = scene.heights[scene.width];
  scene.scale = Math.min((host.clientWidth - 48) / scene.width, (host.clientHeight - 48) / height, 1);
  const frame = $('#scene-viewport-frame');
  const surface = $('#scene-surface');
  frame.style.width = `${scene.width * scene.scale}px`;
  frame.style.height = `${height * scene.scale}px`;
  frame.dataset.width = scene.width;
  surface.style.width = `${scene.width}px`;
  surface.style.height = `${height}px`;
  surface.style.transform = `scale(${scene.scale})`;
  $('#scene-viewport-label').textContent = `${scene.width} × ${height}`;
  $('#scene-scale-label').textContent = `画布 ${Math.round(scene.scale * 100)}%`;
}

function updateSceneElement(element, placement) {
  const value = scenePlacementState(placement);
  element.style.left = `${value.x}px`;
  element.style.top = `${value.y}px`;
  element.style.width = `${value.width}px`;
  element.style.height = `${value.width}px`;
  element.style.transform = `rotate(${value.rotation}deg)`;
  element.style.opacity = value.opacity;
  element.style.zIndex = value.zIndex;
}

function beginScenePointer(event, element, placement, mode) {
  event.preventDefault(); event.stopPropagation();
  selectScenePlacement(placement.id);
  const value = scenePlacementState(placement);
  const start = { x: event.clientX, y: event.clientY, px: value.x, py: value.y, width: value.width };
  try { element.setPointerCapture(event.pointerId); } catch {}
  const move = (moveEvent) => {
    const dx = (moveEvent.clientX - start.x) / scene.scale;
    const dy = (moveEvent.clientY - start.y) / scene.scale;
    if (mode === 'resize') {
      const maxWidth = Math.max(24, Math.min(scene.width - value.x, scene.heights[scene.width] - value.y));
      value.width = Math.min(maxWidth, Math.max(24, Math.round(start.width + Math.max(dx, dy))));
    } else {
      value.x = Math.min(scene.width - value.width, Math.max(0, Math.round(start.px + dx)));
      value.y = Math.min(scene.heights[scene.width] - value.width, Math.max(0, Math.round(start.py + dy)));
    }
    updateSceneElement(element, placement); syncSceneControls();
  };
  const end = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', end);
    window.removeEventListener('pointercancel', end);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
}

function sceneItemKeydown(event, placement) {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Delete', 'Backspace'].includes(event.key)) return;
  event.preventDefault();
  if (event.key === 'Delete' || event.key === 'Backspace') return deleteScenePlacement();
  const value = scenePlacementState(placement);
  const step = event.shiftKey ? 10 : 1;
  if (event.key === 'ArrowLeft') value.x -= step;
  if (event.key === 'ArrowRight') value.x += step;
  if (event.key === 'ArrowUp') value.y -= step;
  if (event.key === 'ArrowDown') value.y += step;
  renderScenePlacements(); syncSceneControls();
}

function renderScenePlacements() {
  const overlay = $('#scene-overlay');
  overlay.replaceChildren();
  for (const placement of scene.placements) {
    const element = document.createElement('div');
    element.className = `scene-item${placement.id === scene.selectedId ? ' selected' : ''}`;
    element.tabIndex = 0; element.role = 'button'; element.ariaLabel = `${placement.name}，可拖动贴纸`;
    element.dataset.placementId = placement.id;
    const image = document.createElement('img'); image.src = svgDataUrl(placement.svg); image.alt = '';
    const handle = document.createElement('span'); handle.className = 'resize-handle'; handle.title = '拖动调整大小';
    element.append(image, handle); updateSceneElement(element, placement);
    element.addEventListener('pointerdown', (event) => beginScenePointer(event, element, placement, event.target === handle ? 'resize' : 'move'));
    element.addEventListener('keydown', (event) => sceneItemKeydown(event, placement));
    overlay.append(element);
  }
  renderSceneLayers();
}

function renderSceneLayers() {
  const list = $('#scene-layer-list'); list.replaceChildren();
  if (!scene.placements.length) {
    const empty = document.createElement('div'); empty.className = 'scene-layer-empty'; empty.textContent = '还没有贴纸，点击上方素材加入。'; list.append(empty); return;
  }
  scene.placements.slice().reverse().forEach((placement) => {
    const button = document.createElement('button');
    button.className = `scene-layer${placement.id === scene.selectedId ? ' active' : ''}`;
    button.textContent = placement.name; button.addEventListener('click', () => selectScenePlacement(placement.id));
    list.append(button);
  });
}

function syncSceneControls() {
  const placement = sceneSelected();
  $('#scene-controls').disabled = !placement; $('#scene-delete').disabled = !placement;
  $('#scene-selection-name').textContent = placement?.name ?? '尚未选择贴纸';
  if (!placement) return;
  const value = scenePlacementState(placement);
  $('#scene-x').value = value.x; $('#scene-y').value = value.y; $('#scene-width').value = value.width; $('#scene-z').value = value.zIndex;
  $('#scene-rotation').value = value.rotation; $('#scene-opacity').value = value.opacity;
  $('#scene-rotation-output').textContent = `${value.rotation}°`; $('#scene-opacity-output').textContent = `${Math.round(value.opacity * 100)}%`;
}

function selectScenePlacement(id) {
  scene.selectedId = id; renderScenePlacements(); syncSceneControls();
}

function addCurrentToScene() {
  const width = Math.min(120, Math.round(scene.width * .24));
  const placement = {
    id: crypto.randomUUID(), name: state.current.name || '未命名贴纸', svg: state.current.svg,
    breakpoints: { 1200: { x: Math.round((1200 - width) / 2), y: 120, width, rotation: 0, opacity: 1, zIndex: scene.placements.length + 2 } },
  };
  scene.placements.push(placement); scene.selectedId = placement.id;
  for (const breakpoint of [390, 320]) scenePlacementState(placement, breakpoint);
  renderScenePlacements(); syncSceneControls(); toast('贴纸已放到试摆页面中央');
}

function deleteScenePlacement() {
  if (!scene.selectedId) return;
  scene.placements = scene.placements.filter((item) => item.id !== scene.selectedId);
  scene.selectedId = scene.placements.at(-1)?.id ?? null;
  renderScenePlacements(); syncSceneControls();
}

function setSceneBreakpoint(width) {
  scene.width = Number(width);
  document.querySelectorAll('[data-scene-width]').forEach((button) => button.classList.toggle('active', Number(button.dataset.sceneWidth) === scene.width));
  scene.placements.forEach((placement) => scenePlacementState(placement));
  fitScene(); renderScenePlacements(); syncSceneControls();
}

function updateSceneSourceDemo() {
  const frame = $('#scene-page'); frame.setAttribute('sandbox', 'allow-forms'); frame.removeAttribute('src'); frame.srcdoc = DEMO_SCENE_HTML;
  scene.source = { type: 'demo', label: '内置状态栏示例' };
  $('#scene-source-status').textContent = '当前使用内置状态栏示例。本地 HTML 以无脚本沙箱打开。';
}

function loadSceneUrl() {
  try {
    const value = $('#scene-url').value.trim(); const url = new URL(value);
    if (!['localhost', '127.0.0.1'].includes(url.hostname)) throw new Error('仅允许 localhost 或 127.0.0.1 开发页面');
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('开发页面必须使用 HTTP 或 HTTPS');
    const frame = $('#scene-page'); frame.removeAttribute('srcdoc'); frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-same-origin'); frame.src = url.href;
    scene.source = { type: 'localhost', value: url.href, label: url.href };
    $('#scene-source-status').textContent = 'localhost 已载入；若页面拒绝 iframe，请检查 X-Frame-Options 或 CSP。';
  } catch (error) { toast(error.message, 'error'); }
}

async function loadSceneHtml(file) {
  if (!file) return;
  if (file.size > 5_000_000) return toast('HTML 文件不能超过 5MB', 'error');
  const html = await file.text(); const frame = $('#scene-page');
  frame.removeAttribute('src'); frame.setAttribute('sandbox', 'allow-forms'); frame.srcdoc = html;
  scene.source = { type: 'html', label: file.name };
  $('#scene-source-status').textContent = `${file.name} 已在无脚本沙箱中载入；相对资源建议改用 localhost 方式预览。`;
}

function generateSceneOutput() {
  try {
    const placement = sceneSelected();
    const output = generatePlacementCode(placement, { format: scene.format, assetPath: $('#scene-asset-path').value.trim() });
    $('#scene-code-output').value = output.combined; $('#scene-copy').disabled = false; toast('响应式接入代码已生成');
  } catch (error) { toast(error.message, 'error'); }
}

function openScene() {
  $('#scene-current-thumb').innerHTML = state.current.svg; $('#scene-current-name').textContent = state.current.name || '当前 SVG';
  if (!$('#scene-page').src && !$('#scene-page').srcdoc) updateSceneSourceDemo();
  $('#scene-dialog').showModal(); requestAnimationFrame(() => { fitScene(); renderScenePlacements(); syncSceneControls(); });
}

function updateSceneNumber(field, key) {
  const placement = sceneSelected(); if (!placement) return;
  const value = scenePlacementState(placement); const input = Number(field.value);
  if (key === 'width') value.width = Math.min(Math.max(24, input), Math.min(scene.width - value.x, scene.heights[scene.width] - value.y));
  else if (key === 'x') value.x = Math.min(scene.width - value.width, Math.max(0, input));
  else if (key === 'y') value.y = Math.min(scene.heights[scene.width] - value.width, Math.max(0, input));
  else value[key] = input;
  renderScenePlacements(); syncSceneControls();
}

$('#asset-name').addEventListener('input', (event) => { state.current.name = event.target.value; markDirty(); });
$('#tags-input').addEventListener('input', () => markDirty());
$('#search').addEventListener('input', renderLibrary);
$('#new-button').addEventListener('click', newAsset);
$('#save-button').addEventListener('click', saveCurrent);
$('#snapshot-button').addEventListener('click', saveCurrent);
$('#ai-form').addEventListener('submit', (event) => { event.preventDefault(); generate(); });
$('#provider-select').addEventListener('change', () => {
  updateProviderFields();
  const provider = state.providers.find((item) => item.id === $('#provider-select').value);
  if (state.apiKeys[provider?.id] || provider?.configured) discoverAvailableModels({ quiet: true });
});
$('#api-key-input').addEventListener('input', persistApiKey);
$('#api-key-input').addEventListener('change', () => discoverAvailableModels());
$('#base-url-input').addEventListener('change', () => {
  const provider = state.providers.find((item) => item.id === $('#provider-select').value);
  if (state.apiKeys[provider?.id] || provider?.configured) discoverAvailableModels({ quiet: true });
});
$('#discover-models').addEventListener('click', () => discoverAvailableModels());
$('#api-key-toggle').addEventListener('click', () => {
  const input = $('#api-key-input');
  const visible = input.type === 'text';
  input.type = visible ? 'password' : 'text';
  $('#api-key-toggle').textContent = visible ? '显示' : '隐藏';
  $('#api-key-toggle').setAttribute('aria-pressed', String(!visible));
  $('#api-key-toggle').setAttribute('aria-label', visible ? '显示 API Key' : '隐藏 API Key');
});
$('#reference-button').addEventListener('click', () => $('#image-input').click());
$('#reference-image').addEventListener('click', () => $('#image-input').click());
$('#image-input').addEventListener('change', async (event) => {
  const file = event.target.files[0]; if (!file) return;
  if (file.size > 10_000_000) return toast('参考图不能超过 10MB', 'error');
  state.reference = await new Promise((resolve) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.readAsDataURL(file); });
  $('#reference-image').src = state.reference; $('#reference-image').hidden = false; $('#reference-button').hidden = true;
  toast('参考图已载入，只会在点击生成时发送给所选模型');
});

for (const id of ['scale', 'rotation', 'opacity']) {
  $(`#${id}`).addEventListener('input', (event) => { state.current.transforms[id] = Number(event.target.value); markDirty(); renderPreview(); });
}
document.querySelectorAll('[data-background]').forEach((button) => button.addEventListener('click', () => {
  document.querySelectorAll('[data-background]').forEach((item) => item.classList.toggle('active', item === button));
  $('#artboard').className = `artboard ${button.dataset.background}`;
}));
$('#zoom-in').addEventListener('click', () => { state.zoom = Math.min(1.8, state.zoom + .1); renderPreview(); });
$('#zoom-out').addEventListener('click', () => { state.zoom = Math.max(.4, state.zoom - .1); renderPreview(); });
$('#source-toggle').addEventListener('click', () => { $('#source-editor').value = state.current.svg; $('#source-status').textContent = '编辑后先安全校验再应用'; $('#source-dialog').showModal(); });
$('#apply-source').addEventListener('click', async (event) => {
  event.preventDefault(); clearTimeout(validationTimer);
  try {
    await api('/api/validate', { method: 'POST', body: JSON.stringify({ svg: $('#source-editor').value }) });
    state.current.svg = $('#source-editor').value.trim(); markDirty(); renderPreview(); $('#source-dialog').close(); toast('源码已安全应用');
  } catch (error) { $('#source-status').textContent = error.message; }
});
$('#refresh-palette').addEventListener('click', renderPalette);
$('#import-button').addEventListener('click', () => $('#file-input').click());
$('#file-input').addEventListener('change', async (event) => {
  const file = event.target.files[0]; if (!file) return;
  try {
    const text = await file.text(); const data = file.name.toLowerCase().endsWith('.svg') ? { name: file.name.replace(/\.svg$/i, ''), tags: ['导入'], svg: text } : JSON.parse(text);
    await api('/api/validate', { method: 'POST', body: JSON.stringify({ svg: data.svg }) });
    state.current = { id: data.id ?? null, name: data.name ?? '导入素材', tags: data.tags ?? ['导入'], svg: data.svg, transforms: data.transforms ?? { scale: 1, rotation: 0, opacity: 1 } };
    markDirty(); syncFields(); toast('素材已导入，保存后进入素材库');
  } catch (error) { toast(error.message, 'error'); }
  event.target.value = '';
});
$('#export-button').addEventListener('click', () => {
  const slug = (state.current.name || 'decoration').replace(/[<>:"/\\|?*]/g, '-');
  download(`${slug}.svg`, state.current.svg, 'image/svg+xml');
  download(`${slug}.svg-atelier.json`, JSON.stringify({ ...state.current, schemaVersion: 1 }, null, 2), 'application/json');
  toast('已导出 SVG 与工程文件');
});

$('#scene-button').addEventListener('click', openScene);
$('#scene-close').addEventListener('click', () => $('#scene-dialog').close());
$('#scene-add-current').addEventListener('click', addCurrentToScene);
$('#scene-delete').addEventListener('click', deleteScenePlacement);
$('#scene-load-url').addEventListener('click', loadSceneUrl);
$('#scene-url').addEventListener('keydown', (event) => { if (event.key === 'Enter') loadSceneUrl(); });
$('#scene-load-html').addEventListener('click', () => $('#scene-html-input').click());
$('#scene-html-input').addEventListener('change', async (event) => {
  await loadSceneHtml(event.target.files[0]); event.target.value = '';
});
$('#scene-load-demo').addEventListener('click', updateSceneSourceDemo);
document.querySelectorAll('[data-scene-width]').forEach((button) => button.addEventListener('click', () => setSceneBreakpoint(button.dataset.sceneWidth)));
document.querySelectorAll('[data-scene-format]').forEach((button) => button.addEventListener('click', () => {
  scene.format = button.dataset.sceneFormat;
  document.querySelectorAll('[data-scene-format]').forEach((item) => item.classList.toggle('active', item === button));
  $('#scene-asset-path').closest('label').hidden = scene.format === 'inline';
}));
for (const [id, key] of [['scene-x', 'x'], ['scene-y', 'y'], ['scene-width', 'width'], ['scene-z', 'zIndex'], ['scene-rotation', 'rotation'], ['scene-opacity', 'opacity']]) {
  $(`#${id}`).addEventListener('input', (event) => updateSceneNumber(event.target, key));
}
$('#scene-generate').addEventListener('click', generateSceneOutput);
$('#scene-copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#scene-code-output').value); toast('代码已复制'); }
  catch { $('#scene-code-output').select(); document.execCommand('copy'); toast('代码已复制'); }
});
$('#scene-export').addEventListener('click', () => {
  download('svg-atelier-scene.json', JSON.stringify({ schemaVersion: 1, kind: 'svg-atelier-scene', source: scene.source, placements: scene.placements }, null, 2), 'application/json');
  toast('试摆方案已导出');
});
new ResizeObserver(() => { if ($('#scene-dialog').open) fitScene(); }).observe($('#scene-viewport-host'));

loadInitial().catch((error) => toast(error.message, 'error'));
