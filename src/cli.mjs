#!/usr/bin/env node
import fs from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createStudioServer } from './server.mjs';
import { validateSvg } from './core/svg.mjs';

function option(args, name, fallback) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : fallback;
}

function openBrowser(url) {
  const command = process.platform === 'win32' ? 'cmd.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/d', '/s', '/c', 'start', '', url] : [url];
  spawn(command, args, { detached: true, stdio: 'ignore', windowsHide: true }).unref();
}

const args = process.argv.slice(2);
const command = args[0] ?? 'studio';

if (command === 'validate') {
  if (!args[1]) throw new Error('用法：svg-atelier validate <文件.svg>');
  const result = validateSvg(await fs.readFile(args[1], 'utf8'));
  console.log(`✓ 安全 SVG · ${result.bytes} bytes · viewBox ${result.viewBox}`);
} else if (command === 'studio') {
  const studio = await createStudioServer({
    port: Number(option(args, '--port', 4317)),
    dataDir: option(args, '--data-dir', undefined),
  });
  console.log(`\nSVG Atelier 已启动\n  ${studio.url}\n  素材库：${studio.dataDir}\n\n按 Ctrl+C 停止。`);
  if (!args.includes('--no-open')) openBrowser(studio.url);
  const stop = async () => { await studio.close(); process.exit(0); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
} else if (command === '--help' || command === '-h' || command === 'help') {
  console.log('SVG Atelier\n\n  svg-atelier studio [--port 4317] [--data-dir PATH] [--no-open]\n  svg-atelier validate <file.svg>');
} else {
  throw new Error(`未知命令：${command}`);
}
