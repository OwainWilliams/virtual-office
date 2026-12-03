import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

// Pictures you attach to a chat message. They are checked, kept in the data folder, and shown in the chat
// from there; the manager also sees them directly, and is given the file path to hand on to staff.

export const MAX_IMAGES = 4;
export const MAX_BYTES = 6 * 1024 * 1024;

// The first bytes decide what a file is. The type the page claims is not trusted.
function sniff(bytes) {
  const starts = (...values) => values.every((value, index) => bytes[index] === value);
  if (starts(0x89, 0x50, 0x4e, 0x47)) return { type: 'image/png', extension: 'png' };
  if (starts(0xff, 0xd8, 0xff)) return { type: 'image/jpeg', extension: 'jpg' };
  if (starts(0x47, 0x49, 0x46, 0x38)) return { type: 'image/gif', extension: 'gif' };
  if (starts(0x52, 0x49, 0x46, 0x46) && bytes.subarray(8, 12).toString('ascii') === 'WEBP') return { type: 'image/webp', extension: 'webp' };
  return null;
}

/**
 * Takes [{ data: base64 }] from the page and returns the ones that are real pictures, saved to the folder
 * as [{ file, path, type, data }]. Anything too big, too many, or not a picture is left out.
 */
export function saveImages(folder, images) {
  const saved = [];
  for (const image of Array.isArray(images) ? images.slice(0, MAX_IMAGES) : []) {
    if (typeof image?.data !== 'string' || image.data.length > MAX_BYTES * 1.4) continue;
    const bytes = Buffer.from(image.data, 'base64');
    const kind = bytes.length && bytes.length <= MAX_BYTES ? sniff(bytes) : null;
    if (!kind) continue;
    fs.mkdirSync(folder, { recursive: true });
    const file = `${randomUUID()}.${kind.extension}`;
    fs.writeFileSync(path.join(folder, file), bytes);
    saved.push({ file, path: path.join(folder, file), type: kind.type, data: bytes.toString('base64') });
  }
  return saved;
}

/** The text the manager reads about attached pictures, so it can pass the files on to staff. */
export function describeImages(images) {
  if (!images.length) return '';
  const list = images.map((image, index) => `${index + 1}. ${image.path}`).join('\n');
  return `\n[${images.length === 1 ? 'A picture is' : `${images.length} pictures are`} attached and shown to you. Saved as:\n${list}\nStaff cannot see the chat: if they need a picture, give them its file path and tell them to open it.]`;
}

/** A turn's prompt: plain text, or text plus the pictures as content blocks. */
export function promptContent(text, images = []) {
  if (!images.length) return text;
  return [
    { type: 'text', text },
    ...images.map((image) => ({ type: 'image', source: { type: 'base64', media_type: image.type, data: image.data } })),
  ];
}
