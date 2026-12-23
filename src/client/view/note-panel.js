/**
 * The conversation notepad shown in the shell's right sidebar (Alt+O).
 *
 * Content is mixed: text paragraphs and images in one ordered list. Pasting or dropping an image
 * inside a paragraph splits that paragraph at the caret and puts the image between the halves.
 * Edits save themselves (debounced) to the Host, per Session, so every browser/refresh sees them.
 */
import React from 'react';
import { takeNoteFocus, useController } from '../state.js';
import { appendImages, imageCount, insertImagesAt, normalizeBlocks, removeImageBlock, setBlockText, textBlock } from '../../../lib/note.js';

const h = React.createElement;
const MAX_IMAGES = 12;
const MAX_IMAGE_CHARS = 2500000;
const MAX_SIDE = 1600;
const SAVE_DELAY_MS = 500;

const makeId = () => {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  return `n-${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

/** Decode, shrink to at most MAX_SIDE and re-encode an image as a WebP (JPEG fallback) data URL. */
const shrinkImage = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onerror = () => reject(new Error('noteImageFailed'));
  reader.onload = () => {
    const source = String(reader.result ?? '');
    const image = new window.Image();
    image.onerror = () => reject(new Error('noteImageFailed'));
    image.onload = () => {
      try {
        const naturalWidth = image.naturalWidth || image.width || 1;
        const naturalHeight = image.naturalHeight || image.height || 1;
        const scale = Math.min(1, MAX_SIDE / Math.max(naturalWidth, naturalHeight));
        const width = Math.max(1, Math.round(naturalWidth * scale));
        const height = Math.max(1, Math.round(naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        context.drawImage(image, 0, 0, width, height);
        let dataUrl = canvas.toDataURL('image/webp', 0.86);
        if (dataUrl.startsWith('data:image/webp') !== true) dataUrl = canvas.toDataURL('image/jpeg', 0.86);
        if (typeof dataUrl !== 'string' || dataUrl.startsWith('data:image/') !== true) throw new Error('noteImageFailed');
        resolve({ dataUrl });
      } catch (failure) {
        reject(failure);
      }
    };
    image.src = source;
  };
  reader.readAsDataURL(file);
});

const imageFilesOf = (list) => [...(list ?? [])].filter((file) => String(file?.type ?? '').startsWith('image/'));

export function NoteTab({ sessionId, t }) {
  const translate = typeof t === 'function' ? t : (key) => key;
  const controller = useController();
  const [blocks, setBlocks] = React.useState(null);
  const [status, setStatus] = React.useState('idle');
  const [error, setError] = React.useState(null);
  const controllerRef = React.useRef(controller);
  controllerRef.current = controller;
  const blocksRef = React.useRef(null);
  blocksRef.current = blocks;
  const sessionRef = React.useRef(sessionId);
  sessionRef.current = sessionId;
  const loadedRef = React.useRef(false);
  const dirtyRef = React.useRef(false);
  const saveTimer = React.useRef(0);
  const textareas = React.useRef(new Map());
  const focusIdRef = React.useRef(null);
  const openFocusRef = React.useRef(false);
  const retryRef = React.useRef(0);
  const fileInput = React.useRef(null);

  // Load this Session's notepad; switching sessions loads the other one.
  React.useEffect(() => {
    let alive = true;
    loadedRef.current = false;
    dirtyRef.current = false;
    window.clearTimeout(saveTimer.current);
    setBlocks(null);
    setStatus('idle');
    setError(null);
    if (controller === null || controller === undefined) return undefined;
    controller.noteGet(sessionId).then((value) => {
      if (alive !== true) return;
      setBlocks(normalizeBlocks(value?.note?.blocks, makeId()));
      loadedRef.current = true;
      dirtyRef.current = false;
      if (takeNoteFocus() === true) openFocusRef.current = true;
    }).catch((failure) => {
      if (alive !== true) return;
      setError(`${translate('noteLoadFailed')}: ${String(failure?.message ?? failure)}`);
      setBlocks(normalizeBlocks(null, makeId()));
      loadedRef.current = true;
      dirtyRef.current = false;
    });
    return () => { alive = false; };
  }, [controller, sessionId]);

  // A transient failure (a fetch interrupted by a browser dialog or a brief host hiccup) retries
  // by itself a few times instead of waiting for the next keystroke.
  const scheduleRetry = () => {
    if (retryRef.current >= 3) return;
    retryRef.current += 1;
    window.setTimeout(() => {
      if (dirtyRef.current === true) flushRef.current();
    }, 2000);
  };

  const flushSave = () => {
    window.clearTimeout(saveTimer.current);
    const active = controllerRef.current;
    const current = blocksRef.current;
    const sid = sessionRef.current;
    if (loadedRef.current !== true || dirtyRef.current !== true || current === null
      || active === null || active === undefined) return;
    dirtyRef.current = false;
    setStatus('saving');
    void active.noteSave(sid, { blocks: current }).then((value) => {
      if (sessionRef.current !== sid) return;
      if (value?.saved === true) {
        retryRef.current = 0;
        setStatus('saved');
        setError(null);
      } else {
        dirtyRef.current = true;
        setStatus('error');
        setError(value?.error ?? translate('noteSaveFailed'));
        scheduleRetry();
      }
    }).catch((failure) => {
      dirtyRef.current = true;
      setStatus('error');
      setError(String(failure?.message ?? failure));
      scheduleRetry();
    });
  };
  const flushRef = React.useRef(flushSave);
  flushRef.current = flushSave;

  // Debounced save after any edit.
  React.useEffect(() => {
    if (loadedRef.current !== true || dirtyRef.current !== true) return undefined;
    window.clearTimeout(saveTimer.current);
    setStatus('saving');
    saveTimer.current = window.setTimeout(() => flushRef.current(), SAVE_DELAY_MS);
    return () => window.clearTimeout(saveTimer.current);
  }, [blocks]);

  // Leaving the tab/session saves what is still pending.
  React.useEffect(() => {
    const sid = sessionId;
    const active = controller;
    return () => {
      window.clearTimeout(saveTimer.current);
      const current = blocksRef.current;
      if (dirtyRef.current !== true || current === null || active === null || active === undefined) return;
      dirtyRef.current = false;
      void active.noteSave(sid, { blocks: current }).catch(() => {});
    };
  }, [sessionId, controller]);

  // After inserting an image the text block that follows it (or a fresh empty one) gets the caret.
  React.useEffect(() => {
    const id = focusIdRef.current;
    if (id === null || blocks === null) return;
    focusIdRef.current = null;
    const node = textareas.current.get(id);
    if (node !== undefined) node.focus();
  }, [blocks]);

  // Alt+O opens the notepad with the caret already on the last line.
  React.useEffect(() => {
    if (blocks === null || openFocusRef.current !== true) return;
    openFocusRef.current = false;
    const last = blocks[blocks.length - 1];
    if (last !== undefined && last.type === 'text') {
      const node = textareas.current.get(last.id);
      if (node !== undefined) {
        node.focus();
        const end = node.value.length;
        if (typeof node.setSelectionRange === 'function') node.setSelectionRange(end, end);
      }
      return;
    }
    const id = makeId();
    focusIdRef.current = id;
    retryRef.current = 0;
    dirtyRef.current = true;
    setBlocks([...blocks, textBlock(id, '')]);
  }, [blocks]);

  // Grow each textarea to its content.
  React.useEffect(() => {
    if (blocks === null) return;
    for (const block of blocks) {
      if (block.type !== 'text') continue;
      const node = textareas.current.get(block.id);
      if (node === null || node === undefined) continue;
      node.style.height = 'auto';
      if (node.scrollHeight > 0) node.style.height = `${node.scrollHeight}px`;
    }
  }, [blocks]);

  const mutate = (next, focusId) => {
    if (focusId !== undefined && focusId !== null) focusIdRef.current = focusId;
    retryRef.current = 0;
    dirtyRef.current = true;
    setBlocks(next);
  };

  const addImageFiles = async (files, target) => {
    const list = imageFilesOf(files);
    if (list.length === 0) return;
    if (imageCount(blocksRef.current ?? []) + list.length > MAX_IMAGES) {
      setError(translate('noteImageLimit'));
      return;
    }
    const prepared = [];
    for (const file of list) {
      try {
        const { dataUrl } = await shrinkImage(file);
        if (dataUrl.length > MAX_IMAGE_CHARS) {
          setError(translate('noteImageTooBig'));
          continue;
        }
        prepared.push({
          id: makeId(),
          dataUrl,
          name: typeof file.name === 'string' && file.name.length > 0 ? file.name.slice(0, 80) : undefined,
        });
      } catch {
        setError(translate('noteImageFailed'));
      }
    }
    if (prepared.length === 0) return;
    const current = blocksRef.current ?? [];
    const result = target === undefined
      ? appendImages(current, prepared, makeId())
      : insertImagesAt(current, target.blockId, target.caret, prepared, makeId());
    setError(null);
    mutate(result.blocks, result.focusId);
  };

  const pasteImages = (event, block) => {
    const items = event.clipboardData?.items;
    if (items === undefined || items === null) return;
    const files = [];
    for (const item of items) {
      if (item?.kind !== 'file' || String(item.type ?? '').startsWith('image/') !== true) continue;
      const file = typeof item.getAsFile === 'function' ? item.getAsFile() : null;
      if (file !== null && file !== undefined) files.push(file);
    }
    if (files.length === 0) return;
    event.preventDefault();
    const node = textareas.current.get(block.id);
    const caret = node === undefined ? (block.text ?? '').length : Math.min(node.selectionStart ?? 0, (block.text ?? '').length);
    void addImageFiles(files, { blockId: block.id, caret });
  };

  const dropImages = (event) => {
    const files = imageFilesOf(event.dataTransfer?.files);
    if (files.length === 0) return;
    event.preventDefault();
    const area = event.target?.closest?.('[data-note-block]') ?? null;
    const blockId = area === null ? undefined : area.getAttribute('data-note-block');
    if (blockId === undefined || blockId === null) {
      void addImageFiles(files, undefined);
      return;
    }
    const block = (blocksRef.current ?? []).find((candidate) => candidate.id === blockId);
    void addImageFiles(files, { blockId, caret: (block?.text ?? '').length });
  };

  // Clicking blank space in the notepad puts the caret at the end of the last text block, so
  // typing can start right away. If the note ends with an image, a fresh paragraph is added.
  const focusLastLine = (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    const target = event.target;
    if (target?.closest?.('.dsc-notepad-text, .dsc-notepad-image, button, input, a, .dsc-notepad-error') !== null) return;
    event.preventDefault();
    const current = blocksRef.current ?? [];
    const last = current[current.length - 1];
    if (last !== undefined && last.type === 'text') {
      const node = textareas.current.get(last.id);
      if (node === undefined) return;
      node.focus();
      const end = node.value.length;
      if (typeof node.setSelectionRange === 'function') node.setSelectionRange(end, end);
      return;
    }
    const id = makeId();
    focusIdRef.current = id;
    mutate([...current, textBlock(id, '')]);
  };

  // Up on the first line / Down on the last line steps into the neighbouring text block (images
  // are skipped), so the caret can travel through the whole note with the arrow keys.
  const moveAcrossBlocks = (event, blockId) => {
    if (event.shiftKey === true || event.ctrlKey === true || event.metaKey === true || event.altKey === true) return;
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    const node = textareas.current.get(blockId);
    if (node === undefined) return;
    const start = node.selectionStart ?? 0;
    const end = node.selectionEnd ?? 0;
    if (start !== end) return;
    const value = node.value ?? '';
    if (event.key === 'ArrowUp') {
      if (value.slice(0, start).includes('\n') === true) return;
      const current = blocksRef.current ?? [];
      for (let index = current.findIndex((block) => block.id === blockId) - 1; index >= 0; index -= 1) {
        if (current[index].type !== 'text') continue;
        const target = textareas.current.get(current[index].id);
        if (target === undefined) return;
        event.preventDefault();
        target.focus();
        const position = target.value.length;
        target.setSelectionRange(position, position);
        return;
      }
      return;
    }
    if (value.slice(start).includes('\n') === true) return;
    const current = blocksRef.current ?? [];
    for (let index = current.findIndex((block) => block.id === blockId) + 1; index < current.length; index += 1) {
      if (current[index].type !== 'text') continue;
      const target = textareas.current.get(current[index].id);
      if (target === undefined) return;
      event.preventDefault();
      target.focus();
      target.setSelectionRange(0, 0);
      return;
    }
  };

  const pasteFromClipboard = async () => {
    try {
      if (typeof navigator.clipboard?.read !== 'function') {
        setError(translate('notePasteUnsupported'));
        return;
      }
      const items = await navigator.clipboard.read();
      const files = [];
      for (const item of items) {
        for (const type of item.types) {
          if (String(type).startsWith('image/') !== true) continue;
          const blob = await item.getType(type);
          files.push(new File([blob], `clipboard.${String(type).split('/')[1] ?? 'png'}`, { type }));
        }
      }
      if (files.length === 0) {
        setError(translate('noteNoImageInClipboard'));
        return;
      }
      await addImageFiles(files, undefined);
    } catch (failure) {
      setError(String(failure?.message ?? failure));
    }
  };

  const statusText = status === 'saving' ? translate('noteSaving')
    : status === 'saved' ? translate('noteSaved')
      : status === 'error' ? translate('noteSaveFailed')
        : '';
  if (blocks === null) {
    return h('div', { className: 'dsc-notepad' }, h('div', { className: 'dsc-notepad-empty' }, translate('noteLoading')));
  }
  return h(
    'div',
    {
      className: 'dsc-notepad',
      onMouseDown: focusLastLine,
      onKeyDown: (event) => {
        if ((event.ctrlKey === true || event.metaKey === true) && event.altKey !== true && event.shiftKey !== true
          && (event.key === 's' || event.key === 'S' || event.code === 'KeyS')) {
          event.preventDefault();
          event.stopPropagation();
          flushSave();
        }
      },
    },
    h(
      'div',
      { className: 'dsc-notepad-head' },
      h('span', { className: 'dsc-notepad-head-title' }, translate('noteTitle')),
      statusText === '' ? null : h('span', { className: `dsc-notepad-status is-${status}` }, statusText),
      h('button', {
        type: 'button',
        className: 'dsc-notepad-btn',
        onClick: () => void pasteFromClipboard(),
      }, translate('notePasteImage')),
      h('button', {
        type: 'button',
        className: 'dsc-notepad-btn',
        onClick: () => fileInput.current?.click(),
      }, translate('noteAddImage')),
      h('input', {
        ref: fileInput,
        type: 'file',
        accept: 'image/*',
        multiple: true,
        style: { display: 'none' },
        onChange: (event) => {
          void addImageFiles(event.target.files, undefined);
          event.target.value = '';
        },
      }),
    ),
    error === null ? null : h('div', { className: 'dsc-notepad-error', role: 'alert' }, error),
    h(
      'div',
      {
        className: 'dsc-notepad-body',
        onDragOver: (event) => {
          if (imageFilesOf(event.dataTransfer?.items ?? event.dataTransfer?.files).length > 0) event.preventDefault();
        },
        onDrop: dropImages,
      },
      blocks.map((block) => (block.type === 'image'
        ? h(
            'div',
            { className: 'dsc-notepad-image', key: block.id },
            h('img', { src: block.dataUrl, alt: block.name ?? '', draggable: false }),
            h('button', {
              type: 'button',
              className: 'dsc-notepad-image-remove',
              title: translate('noteRemoveImage'),
              'aria-label': translate('noteRemoveImage'),
              onClick: () => mutate(removeImageBlock(blocks, block.id, makeId())),
            }, '×'),
          )
        : h(
            'textarea',
            {
              key: block.id,
              className: 'dsc-notepad-text',
              value: block.text ?? '',
              placeholder: translate('notePlaceholder'),
              'data-note-block': block.id,
              rows: 1,
              ref: (node) => {
                if (node === null || node === undefined) textareas.current.delete(block.id);
                else textareas.current.set(block.id, node);
              },
              onChange: (event) => mutate(setBlockText(blocks, block.id, event.target.value)),
              onPaste: (event) => pasteImages(event, block),
              onKeyDown: (event) => moveAcrossBlocks(event, block.id),
            },
          ))),
    ),
  );
}
