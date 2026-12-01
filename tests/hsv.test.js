import test from 'node:test';
import assert from 'node:assert/strict';
import { hex2hsv, hsv2hex } from '../js/color/convert.js';

test('hex2hsv e hsv2hex: cores conhecidas', () => {
  assert.deepEqual(hex2hsv('#ff0000'), [0, 1, 1]);
  assert.deepEqual(hex2hsv('#00ff00'), [120, 1, 1]);
  assert.deepEqual(hex2hsv('#0000ff'), [240, 1, 1]);
  assert.deepEqual(hex2hsv('#000000'), [0, 0, 0]);
  assert.deepEqual(hex2hsv('#ffffff'), [0, 0, 1]);
  assert.equal(hsv2hex(0, 1, 1), '#ff0000');
  assert.equal(hsv2hex(360, 1, 1), '#ff0000');
  assert.equal(hsv2hex(60, 1, 1), '#ffff00');
  assert.equal(hsv2hex(0, 0, 0.5), '#808080');
});

test('hsv2hex(hex2hsv(x)) devolve a mesma cor', () => {
  for (const h of ['#808080', '#c2410c', '#15803d', '#1e3a8a', '#fef200', '#57977e', '#123456', '#fdfdfd']) {
    assert.equal(hsv2hex(...hex2hsv(h)), h);
  }
});
