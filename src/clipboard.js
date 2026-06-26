const MIN_TEXT_LENGTH = 2;
const MAX_TEXT_LENGTH = 10000;

function normalizeClipText(value) {
  return value
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();
}

function shouldCaptureText(value) {
  if (typeof value !== 'string') {
    return false;
  }

  const normalized = normalizeClipText(value);
  return normalized.length >= MIN_TEXT_LENGTH && normalized.length <= MAX_TEXT_LENGTH;
}

module.exports = {
  MAX_TEXT_LENGTH,
  MIN_TEXT_LENGTH,
  normalizeClipText,
  shouldCaptureText
};
