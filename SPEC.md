# Baro.js v1.0.0 — AI & Developer Specification

Direct DOM core in 6 functions — pure ESM, `WeakMap` lifecycle, zero magic (no build, no `Proxy`, imperative, non-reactive).

## Public API (6 functions + `VERSION` in `baro.js`)

1. `el(tag, attrs?, ...children) -> HTMLElement` & `el.svg(tag, attrs?, ...children) -> SVGElement`
   - `el()` creates an HTML element; `el.svg()` creates an SVG-namespace element (`createElementNS`). `attrs` may be omitted or `null`.
   - Special `attrs` keys:
     - `class`: `string | string[]` (applied via `setAttribute('class', ...)` for HTML/SVG compatibility)
     - `style`: `Record<string, string | number>` (supports `--css-vars`; **no auto-`px`** — pass units like `'10px'`, use numbers only for unitless CSS properties such as `opacity` or `zIndex`)
     - `dataset`: `Record<string, string>`
     - `event`: `{ [eventType]: handler | [handler, boolean | AddEventListenerOptions] }` (supports boolean capture option; auto-bound to element `AbortSignal`)
   - `value` is applied **after** children are appended (`'value' in element` assigns the property; other tags use `setAttribute`), so `el('select', { value: 'b' }, ...)` works directly.
   - Mutable DOM boolean properties (`checked`, `selected`, `multiple`, `indeterminate`, `muted`) and `textContent` are assigned directly; all other attributes use `setAttribute` (preventing getter-only `TypeError` on `input.list`, `input.form`, etc.).
   - Basic safety defaults: `innerHTML`, `outerHTML`, `srcdoc`, DOM inline `on*` handlers (`onclick`, `onerror`, etc.), and `javascript:` / `vbscript:` / `data:text/html` URLs are blocked (`data:image/svg+xml` is blocked everywhere except `<img src>`). Baro.js is **not** a full HTML sanitizer sandbox — validate untrusted tag names or external attrs at the application boundary.
   - `null`, `undefined`, `false`, `true` children are skipped; nested arrays are flattened.
2. `abortOf(element) -> AbortSignal`
   - Returns an `AbortSignal` tied to `element`'s lifecycle (aborted automatically on `remove()`).
   - If `element` has already been removed, returns an already-aborted `AbortSignal` without recreating metadata.
3. `onRemove(element, fn)`
   - Registers a cleanup callback executed when `remove()` is called on `element` or any ancestor.
   - If `element` is already removed (including re-entrant calls inside a cleanup), `fn` executes immediately inside `try/catch` without recreating metadata.
4. `remove(root)`
   - **Element-only scope:** `root` must be an `Element` (not `DocumentFragment` or ShadowRoot).
   - Marks `root` and its element subtree as removed, tears down managed descendants in child-to-parent order (aborts signals, runs cleanups with `try/catch` isolation), and removes `root`.
5. `clear(container, ...children) -> container`
   - Safely tears down and removes all child nodes inside `container` (calling `remove()` on child `Element`s and removing text/comment nodes) while keeping `container` and its own lifecycle intact.
   - Resets any `list()` state on `container`, optionally appends replacement `...children` (same flattening/skip rules as `el()`), and returns `container`.
6. `list(container, items, { key, create, empty? })`
   - **Exclusive container rule:** `list` owns all children inside `container`; do not mix static sibling nodes in the same container. String/number `empty` values default to `<li>` inside `<ul>`/`<ol>` and `<div>` otherwise, and update in place when changed.
   - Imperatively syncs `items` into `container` by raw `key` value (`Map` preserves key types such as `1` vs `'1'`).
   - Reorders existing rows using prefix/suffix skip + Longest Increasing Subsequence (LIS) for minimal `insertBefore` DOM moves.
   - Duplicate keys in `items` are warned and skipped.
   - `create(item, index)` must return an `Element` or `{ el: Element, update?(nextItem, index) }` (invalid returns throw `TypeError`). `index` is the 0-based rendered position.
   - Errors thrown inside `update(item)` are caught and logged so remaining rows continue syncing.
   - Detached orphan rows (`parentNode === null`) are automatically removed and recreated cleanly on the next sync; intentionally reparented rows are evicted without destroying them.

## Rules

- Keep UI state and element references in plain JS closures (no `Proxy`, no `querySelector`).
- Centralize derived filtering/sorting into a single helper function so imperative updates never drop active filters.
- Always remove managed elements with `remove(el)`, never raw `el.remove()`.
- Pass `abortOf(root)` to `fetch`, `window.addEventListener`, or async helpers to prevent leaks.
