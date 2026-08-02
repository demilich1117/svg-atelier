import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { AssetStore } from '../src/core/storage.mjs';

const svg = '<svg viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg"><rect width="20" height="20" fill="#abcdef"/></svg>';

test('asset store saves, lists, reloads and snapshots versions', async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'svg-atelier-test-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const store = new AssetStore(root);
  const first = await store.save({ name: '云朵 / 贴纸', tags: ['角色', '角色'], svg });
  const second = await store.save({ ...first, name: '云朵二版' });

  assert.equal((await store.list()).length, 1);
  assert.equal((await store.get(first.id)).name, '云朵二版');
  assert.equal(second.createdAt, first.createdAt);
  const versions = await fs.readdir(path.join(root, first.id, 'versions'));
  assert.equal(versions.length, 1);
  assert.deepEqual(second.tags, ['角色']);

  const deleted = await store.trash(first.id);
  assert.ok(deleted.deletedAt);
  assert.equal((await store.list()).length, 0);
  assert.equal((await store.listTrash()).length, 1);

  const restored = await store.restore(first.id);
  assert.equal(restored.deletedAt, undefined);
  assert.equal((await store.list()).length, 1);
  assert.equal((await store.listTrash()).length, 0);

  await store.trash(first.id);
  await store.deleteForever(first.id);
  assert.equal((await store.listTrash()).length, 0);
});
