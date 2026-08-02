import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { normalizeSvg, extractPalette } from './svg.mjs';

function slugify(value) {
  return String(value ?? 'untitled')
    .normalize('NFKC')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80) || 'untitled';
}

export function createAssetDocument(input) {
  const now = new Date().toISOString();
  const svg = normalizeSvg(input.svg);
  return {
    schemaVersion: 1,
    id: input.id ?? crypto.randomUUID(),
    name: String(input.name ?? '未命名素材').trim() || '未命名素材',
    slug: slugify(input.slug ?? input.name),
    tags: [...new Set((input.tags ?? []).map(String).map((tag) => tag.trim()).filter(Boolean))].slice(0, 20),
    svg,
    palette: extractPalette(svg),
    transforms: { scale: 1, rotation: 0, opacity: 1, ...(input.transforms ?? {}) },
    createdAt: input.createdAt ?? now,
    updatedAt: now,
    provider: input.provider ?? null,
  };
}

export class AssetStore {
  constructor(root) {
    this.root = path.resolve(root);
  }

  async init() {
    await fs.mkdir(this.root, { recursive: true });
  }

  assetDirectory(id) {
    if (!/^[a-f0-9-]{20,}$/i.test(id)) throw new Error('无效素材 ID');
    const directory = path.resolve(this.root, id);
    if (!directory.startsWith(`${this.root}${path.sep}`)) throw new Error('素材路径越界');
    return directory;
  }

  async list() {
    await this.init();
    const entries = await fs.readdir(this.root, { withFileTypes: true });
    const assets = [];
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      try {
        assets.push(JSON.parse(await fs.readFile(path.join(this.root, entry.name, 'asset.json'), 'utf8')));
      } catch {}
    }
    return assets.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  }

  async get(id) {
    return JSON.parse(await fs.readFile(path.join(this.assetDirectory(id), 'asset.json'), 'utf8'));
  }

  async save(input) {
    const asset = createAssetDocument(input);
    const directory = this.assetDirectory(asset.id);
    await fs.mkdir(path.join(directory, 'versions'), { recursive: true });
    try {
      const current = await this.get(asset.id);
      const snapshot = `${current.updatedAt.replace(/[:.]/g, '-')}.json`;
      await fs.writeFile(path.join(directory, 'versions', snapshot), `${JSON.stringify(current, null, 2)}\n`, 'utf8');
      asset.createdAt = current.createdAt;
    } catch {}
    await fs.writeFile(path.join(directory, 'asset.json'), `${JSON.stringify(asset, null, 2)}\n`, 'utf8');
    await fs.writeFile(path.join(directory, `${asset.slug}.svg`), `${asset.svg}\n`, 'utf8');
    return asset;
  }
}
