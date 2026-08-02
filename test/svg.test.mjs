import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSvg, normalizeSvg, extractPalette, SvgValidationError } from '../src/core/svg.mjs';

const SAFE = '<svg viewBox="0 0 100 100"><g data-layer-id="face"><circle cx="50" cy="50" r="40" fill="#ff8fa3" stroke="#2e2a27"/></g></svg>';

test('accepts a safe editable SVG', () => {
  const result = validateSvg(SAFE);
  assert.equal(result.viewBox, '0 0 100 100');
  assert.ok(result.bytes > 0);
});

test('normalizes whitespace and extracts palette', () => {
  assert.match(normalizeSvg(`  ${SAFE}  `), /^<svg/);
  assert.deepEqual(extractPalette(SAFE), ['#ff8fa3', '#2e2a27']);
});

for (const unsafe of [
  '<svg viewBox="0 0 1 1"><script>alert(1)</script></svg>',
  '<svg viewBox="0 0 1 1"><image href="https://example.com/a.png"/></svg>',
  '<svg viewBox="0 0 1 1"><circle onload="alert(1)"/></svg>',
  '<svg viewBox="0 0 1 1"><foreignObject/></svg>',
]) {
  test(`rejects unsafe SVG: ${unsafe.slice(0, 36)}`, () => {
    assert.throws(() => validateSvg(unsafe), SvgValidationError);
  });
}
