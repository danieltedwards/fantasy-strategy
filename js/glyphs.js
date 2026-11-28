/* Oathbound — ink miniatures drawn in the margin of each page. */
(function (OB) {
  'use strict';
  const G = {
    wyrm: '<path d="M8 50c8-2 10-14 18-14s8 10 16 8 6-16 12-22"/><path d="M54 22l4-8-9 3z" class="fill"/><circle cx="53" cy="17" r="1" class="dot"/><path d="M20 37l-2-5M30 38l-1-5M42 41l0-5"/>',
    quill: '<path d="M50 8C32 14 19 30 14 56"/><path d="M50 8c-3 16-15 30-31 36"/><path d="M22 32c6 0 12-3 16-8M18 44c6 0 12-2 17-6"/><path d="M14 56l-2 4" class="rub"/>',
    shield: '<path d="M32 8l20 6c0 20-7 33-20 42C19 47 12 34 12 14z"/><path d="M32 8v48M12 22h40" class="rub"/>',
    sword: '<path d="M32 6l4 6v30h-8V12z"/><path d="M19 42h26" class="rub"/><path d="M32 42v10"/><circle cx="32" cy="55" r="3" class="fill"/>',
    fire: '<path d="M32 52c-13-3-14-17-5-27 0 7 6 9 6 3 0-8 6-13 6-17 11 12 11 36-7 41z"/><path d="M32 52c-4-2-5-8-1-12 1 4 4 4 4 0 4 4 3 10-3 12z" class="rub"/><path d="M16 58l32-6M16 52l32 6"/>',
    flame: '<path d="M32 56c-14-3-15-19-5-30 0 8 6 10 6 4 0-9 6-14 6-19 12 13 12 40-7 45z" class="rub"/><path d="M32 56c-4-2-5-9-1-13 1 4 4 4 4 0 4 4 3 11-3 13z"/>',
    road: '<path d="M14 58L28 12M50 58L36 12"/><path d="M32 52v-6M32 38v-5M32 26v-3M32 18v-2" class="rub"/><circle cx="48" cy="12" r="5"/>',
    heron: '<path d="M30 58l2-17M36 58l-2-17"/><path d="M21 34c4-8 18-8 25-2-6 8-18 10-25 2z"/><path d="M43 30c4-10-4-14-2-20"/><path d="M41 10l12 3" class="rub"/>',
    bell: '<path d="M20 44c0-22 6-30 12-30s12 8 12 30z"/><path d="M16 44h32"/><circle cx="32" cy="51" r="3" class="fill"/><path d="M32 14V8M26 30h12" class="rub"/>',
    bramble: '<path d="M12 56c13-10 18-24 34-42"/><path d="M20 49l-5-2M26 42l1-6M32 35l-6-1M38 26l1-6"/><circle cx="47" cy="14" r="6" class="rub"/><circle cx="47" cy="14" r="2" class="dot"/>',
    lance: '<path d="M10 54L50 14"/><path d="M50 14l6-6-2 8z" class="fill"/><path d="M16 40c4 4 6 6 8 8" class="rub"/><path d="M12 46l6 6"/>',
    crown: '<path d="M12 46l4-26 10 12 6-16 6 16 10-12 4 26z"/><path d="M12 52h40" class="rub"/><circle cx="32" cy="38" r="2.5" class="rub-fill"/>',
    cup: '<path d="M20 12h24c0 16-6 22-12 22s-12-6-12-22z"/><path d="M32 34v14M22 52h20"/><path d="M22 18h20" class="rub"/>',
    tower: '<path d="M20 56V22h24v34z"/><path d="M18 22v-8h6v4h5v-4h6v4h5v-4h6v8"/><path d="M28 56V47c0-6 8-6 8 0v9" class="rub"/><path d="M31 30v6"/>',
    map: '<path d="M10 14l14-4 16 4 14-4v40l-14 4-16-4-14 4z"/><path d="M24 10v40M40 14v40"/><path d="M15 30c4-6 10-4 14 0s10 6 14 0" class="rub"/>',
    owl: '<path d="M18 16l6 6M46 16l-6 6"/><path d="M18 16c0 24 4 38 14 40 10-2 14-16 14-40-8 4-20 4-28 0z"/><circle cx="26" cy="27" r="4" class="rub"/><circle cx="38" cy="27" r="4" class="rub"/><path d="M32 32l-2 4h4z" class="fill"/>',
    sigil: '<circle cx="32" cy="32" r="16"/><path d="M32 16v32M16 32h32" class="rub"/>'
  };

  OB.glyph = function (key, cls = '') {
    const body = G[key] || G.sigil;
    return `<svg class="glyph ${cls}" viewBox="0 0 64 64" aria-hidden="true"><g class="ink">${body}</g></svg>`;
  };
})(globalThis.OB = globalThis.OB || {});
