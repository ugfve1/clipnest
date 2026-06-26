const test = require('node:test');
const assert = require('node:assert/strict');

const {
  normalizeClipText,
  shouldCaptureText
} = require('../src/clipboard');

test('rejects empty, short, and oversized text', () => {
  assert.equal(shouldCaptureText(''), false);
  assert.equal(shouldCaptureText('a'), false);
  assert.equal(shouldCaptureText('x'.repeat(10001)), false);
});

test('accepts ordinary text and normalizes line endings and whitespace', () => {
  assert.equal(shouldCaptureText(' hello '), true);
  assert.equal(normalizeClipText(' hello\r\nworld  '), 'hello\nworld');
});

test('rejects non-string clipboard values', () => {
  assert.equal(shouldCaptureText(null), false);
  assert.equal(shouldCaptureText(undefined), false);
  assert.equal(shouldCaptureText(123), false);
});
