import test from 'node:test';
import assert from 'node:assert/strict';

// Minimal zero-dependency DOM shim for Node 18+
class FakeNode extends EventTarget {
  constructor(nodeType) {
    super();
    this.nodeType = nodeType;
    this.parentNode = null;
    this.childNodes = [];
  }
  remove() {
    if (!this.parentNode) return;
    const idx = this.parentNode.childNodes.indexOf(this);
    if (idx !== -1) this.parentNode.childNodes.splice(idx, 1);
    this.parentNode = null;
  }
}

class FakeText extends FakeNode {
  constructor(text) {
    super(3);
    this.nodeValue = text;
  }
}

class FakeElement extends FakeNode {
  constructor(tag, ns = 'http://www.w3.org/1999/xhtml') {
    super(1);
    this.tagName = ns === 'http://www.w3.org/1999/xhtml' ? tag.toUpperCase() : tag;
    this.namespaceURI = ns;
    this.attrs = new Map();
    this.dataset = {};
    this.style = {
      props: {},
      setProperty(k, v) { this.props[k] = v; },
    };
    this.onclick = null;
    this.onerror = null;
    this._textContent = '';
  }
  get children() { return this.childNodes.filter((n) => n instanceof FakeElement); }
  get firstElementChild() { return this.children[0] ?? null; }
  get nextElementSibling() {
    if (!this.parentNode) return null;
    const s = this.parentNode.children;
    const i = s.indexOf(this);
    return i >= 0 ? (s[i + 1] ?? null) : null;
  }
  get textContent() {
    if (this.childNodes.length === 0) return this._textContent;
    return this.childNodes.map((n) => (n instanceof FakeText ? n.nodeValue : n.textContent)).join('');
  }
  set textContent(v) {
    for (const c of [...this.childNodes]) c.remove();
    this._textContent = String(v);
    if (this._textContent) this.append(new FakeText(this._textContent));
  }
  setAttribute(k, v) { this.attrs.set(k, v); }
  getAttribute(k) { return this.attrs.get(k) ?? null; }
  append(...nodes) {
    for (const n of nodes) {
      if (n.parentNode) n.remove();
      n.parentNode = this;
      this.childNodes.push(n);
    }
  }
  insertBefore(node, ref) {
    if (node.parentNode) node.remove();
    node.parentNode = this;
    if (!ref) { this.childNodes.push(node); return node; }
    const idx = this.childNodes.indexOf(ref);
    if (idx === -1) this.childNodes.push(node);
    else this.childNodes.splice(idx, 0, node);
    return node;
  }
}

class FakeFormElement extends FakeElement {
  constructor(tag) {
    super(tag);
    this._value = '';
  }
  get value() {
    if (this.tagName === 'SELECT') {
      const opts = this.children.filter((c) => c.tagName === 'OPTION');
      const match = opts.find((o) => (o.attrs.get('value') ?? '') === this._value);
      return match ? this._value : (opts[0]?.attrs.get('value') ?? '');
    }
    return this._value;
  }
  set value(v) {
    if (this.tagName === 'SELECT') {
      const opts = this.children.filter((c) => c.tagName === 'OPTION');
      if (opts.some((o) => (o.attrs.get('value') ?? '') === v)) this._value = v;
      return;
    }
    this._value = v;
  }
}

globalThis.Node = FakeNode;
globalThis.Element = FakeElement;
globalThis.document = {
  createElement: (tag) => (['input', 'select', 'textarea'].includes(tag) ? new FakeFormElement(tag) : new FakeElement(tag)),
  createElementNS: (ns, tag) => new FakeElement(tag, ns),
  createTextNode: (txt) => new FakeText(txt),
};

const { VERSION, el, abortOf, onRemove, remove, clear, list } = await import(process.env.BARO_ENTRY || '../baro.js');

test('VERSION is 1.0.0', () => {
  assert.equal(VERSION, '1.0.0');
});

test('el() handles spec: null, boolean/aria attrs, CSS vars, and children flattening', () => {
  const n = el('div', null, 'hello', false, null, undefined, [' ', 'world']);
  assert.equal(n.textContent, 'hello world');

  const btn = el('button', {
    class: ['btn', false, 'primary'],
    style: { '--accent': '#4f46e5', opacity: 0.8 },
    'aria-expanded': false,
    disabled: true,
  }, 'Go');
  assert.equal(btn.getAttribute('class'), 'btn primary');
  assert.equal(btn.style.props['--accent'], '#4f46e5');
  assert.equal(btn.style.opacity, 0.8);
  assert.equal(btn.getAttribute('aria-expanded'), 'false');
  assert.equal(btn.getAttribute('disabled'), '');
});

test('el() applies select value after options and avoids expando value on div', () => {
  const sel = el('select', { value: 'b' },
    el('option', { value: 'a' }, 'A'),
    el('option', { value: 'b' }, 'B')
  );
  assert.equal(sel.value, 'b');

  const div = el('div', { value: 'x' });
  assert.equal('value' in div, false);
  assert.equal(div.getAttribute('value'), 'x');
});

test('el() blocks innerHTML, DOM on* handlers, and unsafe URLs while allowing img data:image/svg+xml and benign attrs', () => {
  const box = el('div', { innerHTML: '<b>bad</b>', onclick: 'alert(1)', online: 'yes' });
  assert.equal(box.getAttribute('innerHTML'), null);
  assert.equal(box.getAttribute('onclick'), null);
  assert.equal(box.getAttribute('online'), 'yes');

  const safeImg = el('img', { src: 'data:image/svg+xml,<svg/>' });
  assert.equal(safeImg.getAttribute('src'), 'data:image/svg+xml,<svg/>');

  const badIframe = el('iframe', { src: 'data:image/svg+xml,<svg/>' });
  assert.equal(badIframe.getAttribute('src'), null);

  const badLink = el('a', { href: ' javascript:alert(1)' });
  assert.equal(badLink.getAttribute('href'), null);
});

test('el.svg() creates SVG namespace elements with class via setAttribute', () => {
  const icon = el.svg('svg', { class: ['icon', 'sm'], viewBox: '0 0 24 24' },
    el.svg('circle', { cx: 12, cy: 12, r: 8 })
  );
  assert.equal(icon.namespaceURI, 'http://www.w3.org/2000/svg');
  assert.equal(icon.getAttribute('class'), 'icon sm');
  assert.equal(icon.children[0].namespaceURI, 'http://www.w3.org/2000/svg');
});

test('remove() tears down child-to-parent, isolates errors, and blocks lifecycle revival', () => {
  const order = [];
  const child = el('span');
  const parent = el('div', {}, child);

  const sig = abortOf(parent);
  onRemove(child, () => { order.push('child-1'); throw new Error('boom'); });
  onRemove(child, () => { order.push('child-2'); });
  onRemove(parent, () => { order.push('parent'); });

  remove(parent);
  assert.deepEqual(order, ['child-1', 'child-2', 'parent']);
  assert.equal(sig.aborted, true);
  assert.equal(abortOf(parent).aborted, true);

  let lateRan = false;
  onRemove(parent, () => { lateRan = true; });
  assert.equal(lateRan, true);
});

test('list() reuses keyed rows, preserves raw key types, isolates update errors, and skips duplicates', () => {
  const ul = el('ul');
  let updated = [];
  const create = (item) => {
    const li = el('li', {}, String(item.v));
    return {
      el: li,
      update: (next) => {
        if (next.id === 1) throw new Error('row error');
        updated.push(next.id);
        li.textContent = String(next.v);
      },
    };
  };

  list(ul, [{ id: 1, v: 'a' }, { id: '1', v: 'b' }, { id: 1, v: 'dup' }], { key: 'id', create });
  assert.equal(ul.children.length, 2);
  const firstRef = ul.children[0];

  list(ul, [{ id: '1', v: 'b2' }, { id: 1, v: 'a2' }], { key: 'id', create });
  assert.equal(ul.children[1], firstRef);
  assert.deepEqual(updated, ['1']);
  assert.equal(ul.children[0].textContent, 'b2');
});

test('list() evicts disposed/orphaned rows safely without touching reparented rows', () => {
  const ul = el('ul');
  const other = el('div');
  const disposed = [];
  let clicks = 0;

  const create = (item) => {
    const li = el('li', { event: { click: () => { clicks++; } } }, item.name);
    onRemove(li, () => disposed.push(item.id));
    return li;
  };

  list(ul, [{ id: 1, name: 'A' }, { id: 2, name: 'B' }, { id: 3, name: 'C' }], { key: 'id', create });
  const [r1, r2, r3] = ul.children;

  remove(r1);       // explicit remove -> must not revive zombie
  r2.remove();       // raw orphan -> must auto-remove on next sync
  other.append(r3);  // reparented -> must stay alive in other

  list(ul, [{ id: 1, name: 'A' }, { id: 2, name: 'B' }, { id: 3, name: 'C' }], { key: 'id', create });
  assert.deepEqual(disposed, [1, 2]);
  assert.equal(other.children[0], r3);
  assert.notEqual(ul.children[0], r1);
  ul.children[0].dispatchEvent(new Event('click'));
  assert.equal(clicks, 1);
});

test('list() empty uses li for ul/ol, div for div, updates string in place, and validates create()', () => {
  const box = el('div');
  list(box, [], { key: 'id', create: () => el('div'), empty: 'Empty 1' });
  assert.equal(box.children[0].tagName, 'DIV');
  assert.equal(box.children[0].textContent, 'Empty 1');

  list(box, [], { key: 'id', create: () => el('div'), empty: 'Empty 2' });
  assert.equal(box.children[0].textContent, 'Empty 2');

  const ul = el('ul');
  list(ul, [], { key: 'id', create: () => el('li'), empty: 'None' });
  assert.equal(ul.children[0].tagName, 'LI');

  assert.throws(() => {
    list(ul, [{ id: 1 }], { key: 'id', create: () => null });
  }, TypeError);
});

test('list() uses prefix/suffix skip + LIS for minimal insertBefore moves', () => {
  const ul = el('ul');
  let moves = 0;
  const origInsertBefore = ul.insertBefore.bind(ul);
  ul.insertBefore = (node, ref) => {
    moves += 1;
    return origInsertBefore(node, ref);
  };

  const makeItems = (n) => Array.from({ length: n }, (_, i) => ({ id: i }));
  const create = (x) => el('li', {}, String(x.id));

  const base = makeItems(20);
  list(ul, base, { key: 'id', create });

  // 1. No-op sync -> 0 moves
  moves = 0;
  list(ul, [...base], { key: 'id', create });
  assert.equal(moves, 0, 'no-op sync must call insertBefore 0 times');

  // 2. First row moved to end -> 1 move (previously 19 moves)
  moves = 0;
  const firstToLast = [...base.slice(1), base[0]];
  list(ul, firstToLast, { key: 'id', create });
  assert.equal(moves, 1, 'moving first row to end must take exactly 1 insertBefore');
  assert.deepEqual(ul.children.map((c) => c.textContent), firstToLast.map((x) => String(x.id)));

  // 3. Last row moved back to front -> 1 move
  moves = 0;
  list(ul, base, { key: 'id', create });
  assert.equal(moves, 1, 'moving last row to front must take exactly 1 insertBefore');
  assert.deepEqual(ul.children.map((c) => c.textContent), base.map((x) => String(x.id)));

  // 4. Swap index 1 and index 18 -> 2 moves
  moves = 0;
  const swapped = [...base];
  [swapped[1], swapped[18]] = [swapped[18], swapped[1]];
  list(ul, swapped, { key: 'id', create });
  assert.equal(moves, 2, 'swapping 2 distant rows must take exactly 2 insertBefore calls');
  assert.deepEqual(ul.children.map((c) => c.textContent), swapped.map((x) => String(x.id)));
});

test('el() converts boolean capture option [handler, true] to { capture: true, signal }', () => {
  const recorded = [];
  const origAdd = FakeElement.prototype.addEventListener;
  FakeElement.prototype.addEventListener = function (type, fn, opts) {
    recorded.push({ type, opts });
    return origAdd.call(this, type, fn, opts);
  };
  try {
    el('div', {
      event: {
        click: [() => {}, true],
        keydown: [() => {}, { passive: true }],
      },
    });
  } finally {
    FakeElement.prototype.addEventListener = origAdd;
  }

  assert.equal(recorded[0].type, 'click');
  assert.equal(recorded[0].opts.capture, true);
  assert.ok(recorded[0].opts.signal instanceof AbortSignal);

  assert.equal(recorded[1].type, 'keydown');
  assert.equal(recorded[1].opts.passive, true);
  assert.ok(recorded[1].opts.signal instanceof AbortSignal);
});

test('clear() tears down children safely while keeping container alive and optionally mounts new children', () => {
  const container = el('div');
  const containerSig = abortOf(container);
  let childCleaned = false;
  let grandCleaned = false;

  const grand = el('span', {}, 'nested');
  const child = el('div', {}, grand);
  onRemove(child, () => { childCleaned = true; });
  onRemove(grand, () => { grandCleaned = true; });
  container.append(child, document.createTextNode('loose text'));

  const ret = clear(container, el('p', {}, 'next'), [null, false, ' tail']);
  assert.equal(ret, container);
  assert.equal(containerSig.aborted, false);
  assert.equal(childCleaned, true);
  assert.equal(grandCleaned, true);
  assert.equal(container.children.length, 1);
  assert.equal(container.textContent, 'next tail');

  // clear() after list() resets list state cleanly
  const ul = el('ul');
  list(ul, [{ id: 1 }], { key: 'id', create: (x) => el('li', {}, x.id) });
  clear(ul);
  assert.equal(ul.childNodes.length, 0);
  list(ul, [{ id: 1 }], { key: 'id', create: (x) => el('li', {}, `new-${x.id}`) });
  assert.equal(ul.children[0].textContent, 'new-1');
});

test('list() passes 0-based rendered index to create(item, index) and update(item, index)', () => {
  const ul = el('ul');
  const create = (item, index) => {
    const li = el('li', {}, `${index}:${item.name}`);
    return {
      el: li,
      update: (next, nextIndex) => { li.textContent = `${nextIndex}:${next.name}`; },
    };
  };

  // Includes duplicate key to confirm index reflects rendered position (0, 1)
  list(ul, [{ id: 'a', name: 'A' }, { id: 'a', name: 'DUP' }, { id: 'b', name: 'B' }], { key: 'id', create });
  assert.deepEqual(ul.children.map((c) => c.textContent), ['0:A', '1:B']);

  // Reorder and verify update receives new indices
  list(ul, [{ id: 'b', name: 'B' }, { id: 'a', name: 'A' }], { key: 'id', create });
  assert.deepEqual(ul.children.map((c) => c.textContent), ['0:B', '1:A']);
});
