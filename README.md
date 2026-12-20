# Baro.js v1.0.0

Direct DOM core in 6 functions — pure ESM, `WeakMap` lifecycle, zero magic.

## CDN (jsDelivr — Zero-Build ESM)

Use directly in any modern browser with no build step:

```html
<script type="module">
  import { el, abortOf, onRemove, remove, clear, list } from 'https://cdn.jsdelivr.net/gh/pariad84/baro.js@v1.0.0/baro.min.js';

  const app = document.getElementById('app');
  clear(app, el('h1', { class: 'title' }, 'Hello Baro.js!'));
</script>
```

Or map it cleanly via `<script type="importmap">` for multi-file apps:

```html
<script type="importmap">
{
  "imports": {
    "baro": "https://cdn.jsdelivr.net/gh/pariad84/baro.js@v1.0.0/baro.min.js"
  }
}
</script>
<script type="module">
  import { el, clear } from 'baro';
  clear(document.body, el('p', null, 'Ready.'));
</script>
```

| File | URL (Pinned `v1.0.0`) | Size |
| --- | --- | --- |
| Minified ESM | `https://cdn.jsdelivr.net/gh/pariad84/baro.js@v1.0.0/baro.min.js` | ~5.3 KB (~2.4 KB gzip) |
| Readable ESM | `https://cdn.jsdelivr.net/gh/pariad84/baro.js@v1.0.0/baro.js` | ~10.7 KB (~3.3 KB gzip) |

> **Version pinning:** Use `@v1.0.0` (exact) or `@1` (latest `1.x`) in production so breaking changes never affect live pages.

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
├── baro.js                         # Core ESM module (~10.7 KB unminified)
├── baro.min.js                     # Minified ESM module (~5.3 KB / ~2.4 KB gzip)
├── baro.d.ts                       # TypeScript definitions
├── package.json                    # ESM package metadata & test scripts
├── llms.txt                        # Self-contained 1-page spec & CDN import for AI & developers
├── README.md
├── LICENSE
├── test/
│   └── baro.test.mjs               # Zero-dependency Node test suite
└── examples/
    ├── task-tracker.html           # Modular demo (serve via local HTTP server)
    ├── task-tracker-standalone.html # Single-file demo (open directly in browser)
    └── benchmark.html              # Browser performance benchmark
```

## Built with Baro.js

- **[mwoya (mwoya.com)](https://mwoya.com/)** — Zero-build MPA running **55 browser-local tools & mini-games** on `baro.js v1.0.0`, including [Web AirDrop (WebRTC P2P file transfer)](https://mwoya.com/tools/p2p-airdrop/), [3D P2P Voxel World](https://mwoya.com/tools/p2p-voxel/), [On-Device AI Face Mosaic](https://mwoya.com/tools/ai-face-mosaic/), and [Local PDF Compressor](https://mwoya.com/tools/pdf-compress/).

## Run Tests

Requires Node.js 18+ (zero external dependencies):

```bash
npm test       # test baro.js
npm run test:min # test baro.min.js
```
