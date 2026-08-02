import { validateSvg } from '../core/svg.mjs';

const PROVIDERS = {
  openai: {
    label: 'OpenAI',
    protocol: 'openai-responses',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-5.6-terra',
    envKey: 'OPENAI_API_KEY',
  },
  compatible: {
    label: 'OpenAI Compatible',
    protocol: 'openai-chat',
    baseUrl: '',
    model: '',
    envKey: 'OPENAI_COMPATIBLE_API_KEY',
  },
  anthropic: {
    label: 'Claude',
    protocol: 'anthropic-messages',
    baseUrl: 'https://api.anthropic.com',
    model: '',
    envKey: 'ANTHROPIC_API_KEY',
  },
  gemini: {
    label: 'Gemini',
    protocol: 'gemini-generate-content',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-3.6-flash',
    envKey: 'GEMINI_API_KEY',
  },
  deepseek: {
    label: 'DeepSeek · 实验性视觉',
    protocol: 'openai-chat',
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-v4-pro',
    envKey: 'DEEPSEEK_API_KEY',
    experimentalVision: true,
  },
};

export function listProviders(env = process.env) {
  return Object.entries(PROVIDERS).map(([id, provider]) => ({
    id,
    ...provider,
    configured: Boolean(env[provider.envKey]),
  }));
}

function generationPrompt({ prompt = '', currentSvg = '' }) {
  return `你是 SVG Atelier 的矢量插画师。根据参考图与用户要求，创作一张原创、可爱、简洁、适合作为前端装饰的静态 SVG。

硬性要求：
- 返回严格 JSON：{"name":"素材名","tags":["标签"],"svg":"<svg ...>...</svg>"}
- SVG 必须有 viewBox，透明背景，轮廓清晰，在 64px 到 512px 显示都可辨认。
- 只用 svg/g/defs/path/circle/ellipse/rect/line/polyline/polygon/gradient/clipPath/mask/filter/use。
- 禁止 script、foreignObject、image、外链、事件属性、字体依赖和 data URL。
- 用 data-layer-id 和 data-layer-name 标记主要可编辑分组。
- 尽量控制在 80 个图形元素内。

用户要求：${prompt || '保留参考图最有辨识度的特征，转化为可爱 Q 版贴纸。'}
${currentSvg ? `这是需要修改的当前 SVG：\n${currentSvg}` : ''}`;
}

function splitDataUrl(dataUrl) {
  const match = String(dataUrl ?? '').match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) throw new Error('请上传 PNG、JPEG、WebP 或 GIF 图片');
  return { mimeType: match[1], data: match[2] };
}

async function requestJson(url, init, signal) {
  const response = await fetch(url, { ...init, signal });
  const text = await response.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!response.ok) {
    const detail = data?.error?.message ?? data?.message ?? data?.raw ?? response.statusText;
    throw new Error(`${response.status} ${detail}`.slice(0, 1000));
  }
  return data;
}

function providerConfig(request) {
  const preset = PROVIDERS[request.provider];
  if (!preset) throw new Error('未知模型提供方');
  const config = {
    ...preset,
    baseUrl: request.baseUrl || preset.baseUrl,
    model: request.model || preset.model,
  };
  if (!config.baseUrl) throw new Error('请填写 API Base URL');
  if (!/^https:\/\//i.test(config.baseUrl) && !/^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?/i.test(config.baseUrl)) {
    throw new Error('API 地址必须使用 HTTPS；仅 localhost 允许 HTTP');
  }
  return { preset, config };
}

function requestApiKey(request, preset, env) {
  return String(request.apiKey || env?.[preset.envKey] || process.env[preset.envKey] || '').trim();
}

function normalizedModels(items) {
  return [...new Set(items.filter(Boolean).map((item) => String(item).replace(/^models\//, '')))].sort((a, b) => a.localeCompare(b));
}

export async function discoverModels(request, options = {}) {
  const { preset, config } = providerConfig(request);
  const apiKey = requestApiKey(request, preset, options.env);
  if (!apiKey) throw new Error(`请填写 API Key，或配置 ${preset.envKey}`);
  const baseUrl = String(config.baseUrl).replace(/\/$/, '');
  let data;

  if (config.protocol === 'anthropic-messages') {
    data = await requestJson(`${baseUrl}/v1/models`, {
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    }, options.signal);
    return normalizedModels((data.data ?? []).map((item) => item.id));
  }

  if (config.protocol === 'gemini-generate-content') {
    data = await requestJson(`${baseUrl}/models?key=${encodeURIComponent(apiKey)}`, {}, options.signal);
    return normalizedModels((data.models ?? [])
      .filter((item) => !item.supportedGenerationMethods || item.supportedGenerationMethods.includes('generateContent'))
      .map((item) => item.name));
  }

  data = await requestJson(`${baseUrl}/models`, {
    headers: { authorization: `Bearer ${apiKey}` },
  }, options.signal);
  return normalizedModels((data.data ?? data.models ?? []).map((item) => typeof item === 'string' ? item : item.id ?? item.name));
}

function extractOpenAIText(data) {
  if (data.output_text) return data.output_text;
  return (data.output ?? []).flatMap((item) => item.content ?? []).map((item) => item.text ?? item.output_text ?? '').join('\n')
    || data.choices?.[0]?.message?.content
    || '';
}

async function callProvider(config, payload, apiKey, signal) {
  const text = generationPrompt(payload);
  const image = payload.imageDataUrl ? splitDataUrl(payload.imageDataUrl) : null;
  const baseUrl = String(config.baseUrl).replace(/\/$/, '');
  if (!apiKey) throw new Error(`请填写 API Key，或配置 ${config.envKey}`);
  if (!config.model) throw new Error('请填写模型名称');

  if (config.protocol === 'openai-responses') {
    const content = [{ type: 'input_text', text }];
    if (payload.imageDataUrl) content.push({ type: 'input_image', image_url: payload.imageDataUrl, detail: 'high' });
    const data = await requestJson(`${baseUrl}/responses`, {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: config.model, input: [{ role: 'user', content }], reasoning: { effort: 'medium' } }),
    }, signal);
    return extractOpenAIText(data);
  }

  if (config.protocol === 'openai-chat') {
    const content = [{ type: 'text', text }];
    if (payload.imageDataUrl) content.push({ type: 'image_url', image_url: { url: payload.imageDataUrl } });
    const data = await requestJson(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: config.model, messages: [{ role: 'user', content }], stream: false }),
    }, signal);
    return extractOpenAIText(data);
  }

  if (config.protocol === 'anthropic-messages') {
    const content = [];
    if (image) content.push({ type: 'image', source: { type: 'base64', media_type: image.mimeType, data: image.data } });
    content.push({ type: 'text', text });
    const data = await requestJson(`${baseUrl}/v1/messages`, {
      method: 'POST',
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: config.model, max_tokens: 16_000, messages: [{ role: 'user', content }] }),
    }, signal);
    return (data.content ?? []).map((item) => item.text ?? '').join('\n');
  }

  if (config.protocol === 'gemini-generate-content') {
    const parts = [];
    if (image) parts.push({ inline_data: { mime_type: image.mimeType, data: image.data } });
    parts.push({ text });
    const data = await requestJson(`${baseUrl}/models/${encodeURIComponent(config.model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ contents: [{ role: 'user', parts }] }),
    }, signal);
    return (data.candidates?.[0]?.content?.parts ?? []).map((item) => item.text ?? '').join('\n');
  }

  throw new Error(`不支持的协议：${config.protocol}`);
}

function parseGenerated(text) {
  const cleaned = String(text).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  let parsed;
  try { parsed = JSON.parse(cleaned); } catch {
    const svg = cleaned.match(/<svg\b[\s\S]*<\/svg>/i)?.[0];
    if (!svg) throw new Error('模型没有返回可识别的 SVG');
    parsed = { name: 'AI 素材', tags: ['AI'], svg };
  }
  validateSvg(parsed.svg);
  return { name: String(parsed.name || 'AI 素材'), tags: Array.isArray(parsed.tags) ? parsed.tags : ['AI'], svg: parsed.svg };
}

export async function generateWithProvider(request, options = {}) {
  const { preset, config } = providerConfig(request);
  const apiKey = requestApiKey(request, preset, options.env);
  const text = await callProvider(config, request, apiKey, options.signal);
  return { ...parseGenerated(text), provider: { id: request.provider, model: config.model } };
}
