import test from 'node:test';
import assert from 'node:assert/strict';
import { generatePlacementCode, sceneClassName } from '../public/scene-code.mjs';

const placement = {
  name: '草莓 云朵',
  svg: '<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>',
  breakpoints: {
    1200: { x: 900, y: 12, width: 80, rotation: 4, opacity: .95, zIndex: 3 },
    390: { x: 290, y: 8, width: 64, rotation: 2, opacity: 1, zIndex: 3 },
    320: { x: 238, y: 6, width: 52, rotation: 0, opacity: 1, zIndex: 3 },
  },
};

test('scene class names are deterministic and safe', () => {
  assert.equal(sceneClassName('Strawberry Cloud!'), 'svg-atelier-strawberry-cloud');
  assert.equal(sceneClassName('草莓 云朵'), 'svg-atelier-草莓-云朵');
});

test('img code contains responsive breakpoint placement', () => {
  const output = generatePlacementCode(placement, { format: 'img', assetPath: './stickers/cloud.svg' });
  assert.match(output.html, /<img/);
  assert.match(output.html, /\.\/stickers\/cloud\.svg/);
  assert.match(output.css, /max-width: 390px/);
  assert.match(output.css, /left: 290px/);
  assert.match(output.css, /pointer-events: none/);
});

test('background and inline formats produce their dedicated markup', () => {
  const background = generatePlacementCode(placement, { format: 'background' });
  assert.match(background.css, /--svg-atelier-source/);
  assert.doesNotMatch(background.html, /<img/);
  const inline = generatePlacementCode(placement, { format: 'inline' });
  assert.match(inline.html, /<svg/);
  assert.match(inline.css, /> svg/);
});
