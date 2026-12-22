'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { validateTree } = require('./tree-checker');

const node = (value, color, left = null, right = null) => ({ value, color, left, right });

test('validates root color, red children, ordering and black height', () => {
  assert.deepEqual(validateTree(node(10, 'black', node(5, 'red'), node(15, 'red'))), []);
  assert.match(validateTree(node(10, 'red'))[0], /root must be black/);
  assert.ok(validateTree(node(10, 'black', node(5, 'red', node(2, 'red')))).some(x => /red child/.test(x)));
  assert.ok(validateTree(node(10, 'black', node(5, 'red', null, node(11, 'red')))).some(x => /Node 11 violates/.test(x)));
  assert.ok(validateTree(node(10, 'black', node(5, 'black'))).some(x => /Black heights differ/.test(x)));
});

function setup() {
  const ids = ['parent', 'side', 'undo', 'tree', 'verdict', 'issues', 'node-form', 'value', 'color', 'error', 'reset', 'example'];
  const element = () => ({
    value: '', textContent: '', disabled: false, children: [], style: {},
    appendChild(child) { this.children.push(child); if (this.children.length === 1 && child.value !== undefined) this.value = child.value; },
    replaceChildren(...children) { this.children = children; if (!children.length) this.value = ''; },
    setAttribute() {}
  });
  const elements = Object.fromEntries(ids.map(id => [id, element()]));
  elements.color.value = 'black';
  elements.side.value = 'left';
  const document = { getElementById: id => elements[id], createElement: element, createElementNS: element };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'tree-checker.js'), 'utf8'), { document });
  return elements;
}

function add(el, value, color, parent, side) {
  el.value.value = String(value);
  el.color.value = color;
  if (parent !== null) el.parent.value = String(parent);
  el.side.value = side || 'left';
  let prevented = false;
  el['node-form'].onsubmit({ preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
}

test('entering and undoing nodes updates validity and preserves placement', () => {
  const el = setup();
  assert.match(el.verdict.textContent, /root to begin/);
  add(el, 10, 'black', null);
  assert.equal(el.value.value, '');
  assert.match(el.verdict.textContent, /^Valid/);
  add(el, 5, 'red', 0, 'left');
  add(el, 12, 'red', 1, 'right');
  assert.match(el.verdict.textContent, /^Invalid/);
  assert.ok(el.issues.children.some(item => /ordering/.test(item.textContent)));
  assert.ok(el.issues.children.some(item => /red child/.test(item.textContent)));
  el.undo.onclick();
  assert.match(el.verdict.textContent, /^Valid/);
  el.reset.onclick();
  assert.match(el.verdict.textContent, /root to begin/);
});

test('rejects duplicate values, invalid values and occupied child positions', () => {
  const el = setup();
  add(el, 10, 'black', null);
  add(el, 5, 'red', 0, 'left');
  add(el, 10, 'red', 0, 'right');
  assert.match(el.error.textContent, /duplicate/);
  add(el, 7, 'red', 0, 'left');
  assert.match(el.error.textContent, /occupied/);
  add(el, '9007199254740992', 'red', 0, 'right');
  assert.match(el.error.textContent, /safe integer/);
  assert.match(el.verdict.textContent, /^Valid/);
  add(el, 15, 'red', 0, 'right');
  assert.equal(el.error.textContent, '');
});

test('screenshot example identifies both ordering and black-height violations', () => {
  const el = setup();
  el.example.onclick();
  assert.match(el.verdict.textContent, /^Invalid/);
  assert.ok(el.issues.children.some(item => /Node 30 violates/.test(item.textContent)));
  assert.ok(el.issues.children.some(item => /Black heights differ at node 50/.test(item.textContent)));
  assert.equal(el.parent.children.length, 9);
});
