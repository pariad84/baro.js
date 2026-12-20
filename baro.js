// =========================================================================
// Baro.js v1.0.0 — Direct DOM core in 6 functions (pure ESM, WeakMap lifecycle)
// Public API (6): el (+ el.svg), abortOf, onRemove, remove, clear, list
// =========================================================================

export const VERSION = '1.0.0';

const SVG_NS = 'http://www.w3.org/2000/svg';
const metaMap = new WeakMap();
const removedSet = new WeakSet();

const URL_ATTRS = new Set(['href', 'src', 'action', 'formaction']);
const BLOCKED_KEYS = new Set(['innerhtml', 'outerhtml', 'srcdoc']);
const DOM_BOOL_PROPS = new Set(['checked', 'selected', 'multiple', 'indeterminate', 'muted']);
const ENUM_BOOL_ATTRS = new Set(['draggable', 'spellcheck', 'contenteditable']);
const INLINE_EVENT_RE = /^on[a-z]/i;

function ensureMeta(element) {
  let meta = metaMap.get(element);
  if (!meta) {
    meta = {};
    metaMap.set(element, meta);
  }
  return meta;
}

function ensureAbort(element) {
  const meta = ensureMeta(element);
  if (!meta.ac) meta.ac = new AbortController();
  return meta.ac;
}

function isUnsafeUrl(val, allowDataSvg = false) {
  const s = String(val).replace(/[\u0000-\u001F\u007F\s]+/g, '').toLowerCase();
  return (
    s.startsWith('javascript:') ||
    s.startsWith('vbscript:') ||
    s.startsWith('data:text/html') ||
    (!allowDataSvg && s.startsWith('data:image/svg+xml'))
  );
}

function appendChild(parent, child) {
  if (child == null || child === false || child === true) return;
  if (Array.isArray(child)) {
    for (const c of child) appendChild(parent, c);
    return;
  }
  parent.append(child instanceof Node ? child : document.createTextNode(String(child)));
}

function createEl(element, attrs, children) {
  let hasPendingValue = false;
  let pendingValue = '';

  if (attrs && typeof attrs === 'object') {
    for (const [key, val] of Object.entries(attrs)) {
      if (val === undefined || val === null) continue;
      const lower = key.toLowerCase();

      if (BLOCKED_KEYS.has(lower) || (INLINE_EVENT_RE.test(lower) && lower in element)) {
        console.warn(lower === 'srcdoc' ? `[baro] blocked unsafe attribute "${key}"` : `[baro] blocked unsafe attribute/handler "${key}" (use event: { ... } or text children)`);
        continue;
      }

      if (key === 'style' && typeof val === 'object') {
        for (const [prop, v] of Object.entries(val)) {
          if (v == null || v === false) continue;
          if (prop.includes('-')) element.style.setProperty(prop, String(v));
          else element.style[prop] = v;
        }
      } else if (key === 'dataset' && typeof val === 'object') {
        Object.assign(element.dataset, val);
      } else if (key === 'event' && typeof val === 'object') {
        const { signal } = ensureAbort(element);
        for (const [type, entry] of Object.entries(val)) {
          if (!entry) continue;
          const [handler, rawOpts] = Array.isArray(entry) ? entry : [entry, undefined];
          const listenerOpts = typeof rawOpts === 'boolean'
            ? { capture: rawOpts, signal }
            : { ...rawOpts, signal };
          element.addEventListener(type, handler, listenerOpts);
        }
      } else if (key === 'class') {
        const cls = Array.isArray(val) ? val.filter(Boolean).join(' ') : (val ? String(val) : '');
        if (cls) element.setAttribute('class', cls);
      } else if (DOM_BOOL_PROPS.has(key)) {
        element[key] = Boolean(val);
      } else if (key === 'textContent') {
        element.textContent = String(val);
      } else if (key === 'value') {
        hasPendingValue = true;
        pendingValue = String(val);
      } else if (typeof val === 'boolean') {
        if (lower.startsWith('aria-') || ENUM_BOOL_ATTRS.has(lower)) {
          element.setAttribute(key, String(val));
        } else if (val) {
          element.setAttribute(key, '');
        }
      } else if (URL_ATTRS.has(lower) && isUnsafeUrl(val, lower === 'src' && element.tagName === 'IMG')) {
        console.warn(`[baro] blocked unsafe URL in "${key}"`);
      } else {
        element.setAttribute(key, String(val));
      }
    }
  }

  for (const child of children) appendChild(element, child);

  if (hasPendingValue) {
    if ('value' in element) {
      if (!(element.tagName === 'INPUT' && element.type === 'file' && pendingValue !== '')) {
        element.value = pendingValue;
      }
    } else {
      element.setAttribute('value', pendingValue);
    }
  }

  return element;
}

export function el(tag, attrs, ...children) {
  return createEl(document.createElement(tag), attrs, children);
}

el.svg = function svg(tag, attrs, ...children) {
  return createEl(document.createElementNS(SVG_NS, tag), attrs, children);
};

export function abortOf(element) {
  if (removedSet.has(element)) return AbortSignal.abort();
  return ensureAbort(element).signal;
}

export function onRemove(element, fn) {
  if (typeof fn !== 'function') return;
  if (removedSet.has(element)) {
    try { fn(); } catch (err) { console.error('[baro] remove error:', err); }
    return;
  }
  const meta = ensureMeta(element);
  if (!meta.cleanups) meta.cleanups = new Set();
  meta.cleanups.add(fn);
}

function teardownOne(element) {
  removedSet.add(element);
  const meta = metaMap.get(element);
  if (!meta) return;
  metaMap.delete(element);
  meta.ac?.abort();
  if (meta.cleanups) {
    for (const fn of meta.cleanups) {
      try { fn(); } catch (err) { console.error('[baro] remove error:', err); }
    }
  }
}

export function remove(root) {
  if (!root) return;
  const targets = [];
  const stack = [root];

  while (stack.length > 0) {
    const cur = stack.pop();
    removedSet.add(cur);
    if (metaMap.has(cur)) targets.push(cur);
    for (let child = cur.firstElementChild; child; child = child.nextElementSibling) {
      stack.push(child);
    }
  }

  for (let i = targets.length - 1; i >= 0; i--) {
    teardownOne(targets[i]);
  }
  root.remove();
}

export function clear(container, ...children) {
  if (!container || container.nodeType !== 1) return container;
  for (const child of [...container.childNodes]) {
    if (child.nodeType === 1) {
      remove(child);
    } else if (child.parentNode === container) {
      child.remove();
    }
  }
  const meta = metaMap.get(container);
  if (meta) {
    meta.emptyEl = null;
    if (meta.listMap) meta.listMap.clear();
  }
  for (const child of children) appendChild(container, child);
  return container;
}

function computeLisIndices(seq) {
  const n = seq.length;
  const tails = [];
  const prev = new Array(n);
  for (let i = 0; i < n; i++) {
    const val = seq[i];
    if (val < 0) continue;
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (seq[tails[mid]] < val) lo = mid + 1;
      else hi = mid;
    }
    prev[i] = lo > 0 ? tails[lo - 1] : -1;
    tails[lo] = i;
  }
  const lis = [];
  let k = tails.length > 0 ? tails[tails.length - 1] : -1;
  while (k !== -1) {
    lis.push(k);
    k = prev[k];
  }
  return lis;
}

function placeByLis(container, ordered) {
  const len = ordered.length;
  if (len === 0) return;

  const existing = container.children;
  if (existing.length === 0) {
    for (let i = 0; i < len; i++) container.insertBefore(ordered[i], null);
    return;
  }

  let start = 0;
  let oldEnd = existing.length - 1;
  while (start < len && start <= oldEnd && existing[start] === ordered[start]) {
    start++;
  }
  if (start === len) return;

  let end = len - 1;
  while (end >= start && oldEnd >= start && existing[oldEnd] === ordered[end]) {
    end--;
    oldEnd--;
  }
  if (start > end) return;

  const oldIndexMap = new Map();
  for (let i = start; i <= oldEnd; i++) {
    oldIndexMap.set(existing[i], i - start);
  }

  const midLen = end - start + 1;
  const seq = new Array(midLen);
  for (let i = 0; i < midLen; i++) {
    const idx = oldIndexMap.get(ordered[start + i]);
    seq[i] = idx !== undefined ? idx : -1;
  }

  const lis = computeLisIndices(seq);
  let lisPtr = 0;
  let anchor = end + 1 < len ? ordered[end + 1] : null;

  for (let i = midLen - 1; i >= 0; i--) {
    const elNode = ordered[start + i];
    if (lisPtr < lis.length && lis[lisPtr] === i) {
      lisPtr++;
    } else {
      container.insertBefore(elNode, anchor);
    }
    anchor = elNode;
  }
}

export function list(container, items, { key, create, empty }) {
  const meta = ensureMeta(container);
  if (!meta.listMap) meta.listMap = new Map();
  const elementMap = meta.listMap;

  if (items.length === 0) {
    for (const itemEl of [...elementMap.values()]) remove(itemEl);
    elementMap.clear();
    if (empty) {
      if (!meta.emptyEl) {
        const emptyTag = (container.tagName === 'UL' || container.tagName === 'OL') ? 'li' : 'div';
        meta.emptyEl = typeof empty === 'function' ? empty() : el(emptyTag, { class: 'empty-state' }, empty);
        container.append(meta.emptyEl);
      } else if (typeof empty === 'string' || typeof empty === 'number') {
        meta.emptyEl.textContent = String(empty);
      }
    } else if (meta.emptyEl) {
      remove(meta.emptyEl);
      meta.emptyEl = null;
    }
    return;
  }

  if (meta.emptyEl) {
    remove(meta.emptyEl);
    meta.emptyEl = null;
  }

  const nextKeys = new Set();
  const nextElements = [];

  for (const item of items) {
    const k = typeof key === 'function' ? key(item) : item[key];
    if (nextKeys.has(k)) {
      console.warn(`[baro] duplicate key "${String(k)}" skipped in list()`);
      continue;
    }
    nextKeys.add(k);

    let itemEl = elementMap.get(k);
    if (itemEl && itemEl.parentNode !== container) {
      elementMap.delete(k);
      if (itemEl.parentNode === null) remove(itemEl);
      itemEl = undefined;
    }

    const index = nextElements.length;
    if (itemEl) {
      const itemUpdate = metaMap.get(itemEl)?.itemUpdate;
      if (itemUpdate) {
        try { itemUpdate(item, index); } catch (err) { console.error('[baro] list update error:', err); }
      }
    } else {
      const created = create(item, index);
      if (!(created instanceof Element) && !(created?.el instanceof Element)) {
        throw new TypeError('[baro] list "create" must return an Element or { el: Element, update? }');
      }
      if (created instanceof Element) {
        itemEl = created;
      } else {
        itemEl = created.el;
        if (typeof created.update === 'function') {
          ensureMeta(itemEl).itemUpdate = created.update;
        }
      }
      elementMap.set(k, itemEl);
      const trackedEl = itemEl;
      onRemove(trackedEl, () => {
        if (elementMap.get(k) === trackedEl) elementMap.delete(k);
      });
    }
    nextElements.push(itemEl);
  }

  for (const [k, itemEl] of [...elementMap.entries()]) {
    if (!nextKeys.has(k)) {
      elementMap.delete(k);
      remove(itemEl);
    }
  }

  placeByLis(container, nextElements);
}
