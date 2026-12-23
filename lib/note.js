/**
 * Pure helpers for a conversation notepad: an ordered list of text and image blocks.
 *
 * Text and images are mixed freely: pasting or dropping an image into a text block splits that
 * block at the caret and puts the image between the halves. The UI keeps at least one text block
 * so there is always somewhere to type.
 */

export const textBlock = (id, text = '') => ({ id, type: 'text', text });
export const imageBlock = (id, dataUrl, name) => ({
  id,
  type: 'image',
  dataUrl,
  ...(typeof name === 'string' && name.length > 0 ? { name } : {}),
});

/** Every block in a loaded note, or one empty text block when there is nothing yet. */
export function normalizeBlocks(blocks, nextId) {
  if (!Array.isArray(blocks) || blocks.length === 0) return [textBlock(nextId, '')];
  const kept = blocks.filter((block) => block !== null && typeof block === 'object'
    && typeof block.id === 'string'
    && (block.type === 'text' || (block.type === 'image' && typeof block.dataUrl === 'string')));
  if (kept.length === 0) return [textBlock(nextId, '')];
  if (kept.some((block) => block.type === 'text') !== true) kept.push(textBlock(nextId, ''));
  return kept;
}

/** Set one text block's text; non-text blocks and unknown ids are ignored. */
export function setBlockText(blocks, id, text) {
  return blocks.map((block) => (block.id === id && block.type === 'text' ? { ...block, text } : block));
}

/**
 * Insert images at the caret of a text block. Returns the new blocks and the id of the text block
 * that follows the images (the caller focuses it). A trailing empty text block is always added so
 * the reader can keep typing after the images.
 */
export function insertImagesAt(blocks, blockId, caret, images, nextTextId) {
  const index = blocks.findIndex((block) => block.id === blockId && block.type === 'text');
  if (index < 0) return appendImages(blocks, images, nextTextId);
  const block = blocks[index];
  const source = typeof block.text === 'string' ? block.text : '';
  const at = Math.max(0, Math.min(source.length, Number.isFinite(caret) ? caret : source.length));
  const before = source.slice(0, at);
  const after = source.slice(at);
  const next = blocks.slice(0, index);
  if (before.length > 0) next.push({ ...block, text: before });
  for (const image of images) next.push(imageBlock(image.id, image.dataUrl, image.name));
  next.push(textBlock(nextTextId, after));
  next.push(...blocks.slice(index + 1));
  return { blocks: next, focusId: nextTextId };
}

/** Append images at the end, reusing an empty trailing text block rather than adding another one. */
export function appendImages(blocks, images, nextTextId) {
  const list = Array.isArray(blocks) ? blocks : [];
  const last = list[list.length - 1];
  const next = list.slice();
  if (last !== undefined && last.type === 'text' && (last.text ?? '') === '') next.pop();
  for (const image of images) next.push(imageBlock(image.id, image.dataUrl, image.name));
  next.push(textBlock(nextTextId, ''));
  return { blocks: next, focusId: nextTextId };
}

/** Remove an image block; a note is never left without a text block. */
export function removeImageBlock(blocks, id, nextTextId) {
  const next = blocks.filter((block) => !(block.id === id && block.type === 'image'));
  if (next.some((block) => block.type === 'text') !== true) next.push(textBlock(nextTextId, ''));
  return next;
}

/** How many images a note holds. */
export function imageCount(blocks) {
  return (Array.isArray(blocks) ? blocks : []).filter((block) => block?.type === 'image').length;
}
