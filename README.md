# Baro.js v1.0.0

Direct DOM core in 6 functions — pure ESM, `WeakMap` lifecycle, zero magic.

## Core API (6 Functions)

```js
import { el, abortOf, onRemove, remove, clear, list } from './baro.js';
```

- **`el(tag, attrs?, ...children)` / `el.svg(...)`**: Create real HTML or SVG elements with `class`, `style` (including `--css-vars`), `dataset`, and `event` listeners automatically tied to the element's `AbortSignal`.
- **`abortOf(element)`**: Get an `AbortSignal` tied to `element`'s lifecycle (automatically aborted on `remove()`).
- **`onRemove(element, fn)`**: Register cleanup callbacks executed in child-to-parent order on `remove()`.
- **`remove(root)`**: Tear down `root` and all managed descendants with error isolation and remove `root` from the DOM.
- **`clear(container, ...children)`**: Safely tear down and remove all children while keeping `container` alive, optionally appending replacement children.
- **`list(container, items, { key, create, empty? })`**: Keyed imperative list synchronization with DOM reuse (`{ el, update }`), LIS minimal moves, and automatic cleanup of removed/orphaned rows.

## Directory Structure

```text
baro.js-1.0.0/
├── baro.js                         # Core ESM module (~10 KB unminified)
├── baro.d.ts                       # TypeScript definitions
├── package.json                    # ESM package metadata & test script
├── SPEC.md                         # Concise 1-page spec for AI & developers
├── README.md
├── LICENSE
├── test/
│   └── baro.test.mjs               # Zero-dependency Node test suite
└── examples/
    ├── task-tracker.html           # Modular demo (serve via local HTTP server)
    ├── task-tracker-standalone.html # Single-file demo (open directly in browser)
    └── benchmark.html              # Browser performance benchmark
```

## Run Tests

Requires Node.js 18+ (zero external dependencies):

```bash
npm test
```
