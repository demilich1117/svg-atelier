const SAMPLE_SVG = `<svg viewBox="0 0 320 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="草莓云朵"><defs><linearGradient id="cloud" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf8"/><stop offset="1" stop-color="#f2e8dd"/></linearGradient></defs><g data-layer-id="shadow" data-layer-name="贴纸阴影" opacity=".16"><ellipse cx="160" cy="274" rx="92" ry="18" fill="#665e59"/></g><g data-layer-id="cloud" data-layer-name="云朵"><path d="M77 231c-33 0-53-18-53-44 0-23 17-41 41-44 5-38 34-65 72-65 30 0 55 17 67 43 8-5 18-8 28-8 31 0 56 25 56 56 0 34-26 62-64 62H77z" fill="url(#cloud)" stroke="#2e2927" stroke-width="8" stroke-linejoin="round"/></g><g data-layer-id="face" data-layer-name="表情" fill="#2e2927"><ellipse cx="118" cy="181" rx="8" ry="11"/><ellipse cx="203" cy="181" rx="8" ry="11"/><path d="M143 201c10 12 25 12 35 0" fill="none" stroke="#2e2927" stroke-width="7" stroke-linecap="round"/><ellipse cx="91" cy="202" rx="17" ry="9" fill="#e96f78" opacity=".38"/><ellipse cx="230" cy="202" rx="17" ry="9" fill="#e96f78" opacity=".38"/></g><g data-layer-id="strawberry" data-layer-name="草莓"><path d="M160 112c-31-8-51-27-48-50 27-4 43 4 48 20 8-17 26-24 48-17-2 22-19 40-48 47z" fill="#87cdb9" stroke="#2e2927" stroke-width="7" stroke-linejoin="round"/><path d="M119 111c0-28 18-48 41-48s41 20 41 48c0 36-25 63-41 76-16-13-41-40-41-76z" fill="#e96f78" stroke="#2e2927" stroke-width="8"/><g fill="#efd27c"><ellipse cx="143" cy="110" rx="4" ry="7"/><ellipse cx="177" cy="108" rx="4" ry="7"/><ellipse cx="160" cy="137" rx="4" ry="7"/></g></g></svg>`;

const $ = (selector) => document.querySelector(selector);
const state = { assets: [], current: { id: null, name: '草莓云朵', tags: ['贴纸', '示例'], svg: SAMPLE_SVG, transforms: { scale: 1, rotation: 0, opacity: 1 } }, providers: [], reference: '', zoom: 1, dirty: false };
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
  $('#provider-help').textContent = `${provider.configured ? '密钥已从环境变量载入' : `未配置 ${provider.envKey}`}${provider.experimentalVision ? ' · 图片输入为实验性' : ''}`;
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

$('#asset-name').addEventListener('input', (event) => { state.current.name = event.target.value; markDirty(); });
$('#tags-input').addEventListener('input', () => markDirty());
$('#search').addEventListener('input', renderLibrary);
$('#new-button').addEventListener('click', newAsset);
$('#save-button').addEventListener('click', saveCurrent);
$('#snapshot-button').addEventListener('click', saveCurrent);
$('#generate-button').addEventListener('click', generate);
$('#provider-select').addEventListener('change', updateProviderFields);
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

loadInitial().catch((error) => toast(error.message, 'error'));
