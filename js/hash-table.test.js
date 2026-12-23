'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function setup() {
  const ids = ['size', 'modulus', 'method', 'second-modulus', 'second-modulus-label', 'key', 'insert-form', 'example', 'reset', 'message', 'indices', 'slots', 'array', 'error', 'result'];
  const element = () => ({
    value: '', textContent: '', hidden: false, children: [],
    appendChild(child) { this.children.push(child); },
    replaceChildren(...children) { this.children = children; }
  });
  const elements = Object.fromEntries(ids.map(id => [id, element()]));
  elements.size.value = '10';
  elements.modulus.value = '2';
  elements.method.value = 'quadratic';
  elements['second-modulus'].value = '7';
  elements['second-modulus-label'].hidden = true;
  const document = { getElementById: id => elements[id], createElement: element };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'hash-table.js'), 'utf8'), { document });
  return elements;
}

function insert(el, key) {
  el.key.value = String(key);
  let prevented = false;
  el['insert-form'].onsubmit({ preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
}

test('individual submissions update immediately, clear input, and retain prior keys', () => {
  const el = setup();
  assert.equal(el.array.textContent, '[_, _, _, _, _, _, _, _, _, _]');
  insert(el, 10);
  assert.equal(el.key.value, '');
  assert.equal(el.array.textContent, '[10, _, _, _, _, _, _, _, _, _]');
  insert(el, 20);
  assert.equal(el.array.textContent, '[10, 20, _, _, _, _, _, _, _, _]');
  insert(el, -1);
  assert.equal(el.array.textContent, '[10, 20, -1, _, _, _, _, _, _, _]');
});

test('example and reset operate on the stored keys', () => {
  const el = setup();
  el.example.onclick();
  assert.equal(el.array.textContent, '[12, 22, 15, _, 32, 25, 45, 35, _, 42]');
  el.reset.onclick();
  assert.equal(el.array.textContent, '[_, _, _, _, _, _, _, _, _, _]');
  insert(el, 12);
  assert.equal(el.array.textContent, '[12, _, _, _, _, _, _, _, _, _]');
});

test('linear probing fills the table and refuses an extra key without losing data', () => {
  const el = setup();
  el.size.value = '3';
  el.modulus.value = '1';
  el.method.value = 'linear';
  el.method.onchange();
  for (const key of [1, 2, 3]) insert(el, key);
  assert.equal(el.array.textContent, '[1, 2, 3]');
  insert(el, 4);
  assert.match(el.error.textContent, /Cannot insert 4/);
  assert.equal(el.key.value, '4');
  assert.equal(el.array.textContent, '[1, 2, 3]');
  el.size.value = '4';
  el.size.oninput();
  insert(el, 4);
  assert.equal(el.array.textContent, '[1, 2, 3, 4]');
});

test('quadratic probing rejects exhausted sequences while allowing other keys', () => {
  const el = setup();
  el.size.value = '4';
  el.modulus.value = '2';
  el.size.oninput();
  insert(el, 2);
  insert(el, 4);
  insert(el, 6);
  assert.match(el.error.textContent, /Cannot insert 6/);
  assert.equal(el.array.textContent, '[2, 4, _, _]');
  insert(el, 1);
  assert.equal(el.array.textContent, '[2, 4, 1, _]');
});

test('double hashing uses the second hash and handles negative keys', () => {
  const el = setup();
  el.size.value = '7';
  el.modulus.value = '1';
  el['second-modulus'].value = '5';
  el.method.value = 'double';
  el.method.onchange();
  assert.equal(el['second-modulus-label'].hidden, false);
  for (const key of [0, 7, 14, -1]) insert(el, key);
  assert.equal(el.array.textContent, '[0, -1, _, 7, _, 14, _]');
  el['second-modulus'].value = '1';
  el['second-modulus'].oninput();
  assert.equal(el.array.textContent, '[0, 7, 14, -1, _, _, _]');
  el.method.value = 'linear';
  el.method.onchange();
  assert.equal(el['second-modulus-label'].hidden, true);
});

test('invalid keys and duplicates retain the current table and input', () => {
  const el = setup();
  insert(el, 10);
  for (const value of ['', '1,2', '1.5', '9007199254740992', '10']) {
    insert(el, value);
    assert.notEqual(el.error.textContent, '');
    assert.equal(el.key.value, value);
    assert.equal(el.array.textContent, '[10, _, _, _, _, _, _, _, _, _]');
    assert.equal(el.result.hidden, false);
  }
});

test('changing settings recalculates without discarding keys on failure', () => {
  const el = setup();
  el.method.value = 'linear';
  el.method.onchange();
  for (const key of [1, 2, 3]) insert(el, key);
  el.size.value = '2';
  el.size.oninput();
  assert.match(el.message.textContent, /Cannot insert 3/);
  insert(el, 4);
  assert.match(el.message.textContent, /Cannot insert 3/);
  el.size.value = '4';
  el.size.oninput();
  assert.equal(el.array.textContent, '[2, 1, 3, _]');
  insert(el, 4);
  assert.equal(el.array.textContent, '[2, 1, 3, 4]');
});

test('invalid settings hide stale results and preserve inserted keys', () => {
  const el = setup();
  insert(el, 10);
  el.size.value = '0';
  el.size.oninput();
  assert.match(el.error.textContent, /Table size/);
  assert.equal(el.result.hidden, true);
  el.size.value = '10';
  el.size.oninput();
  assert.equal(el.result.hidden, false);
  assert.equal(el.array.textContent, '[10, _, _, _, _, _, _, _, _, _]');
  el['second-modulus'].value = '0';
  el.method.value = 'double';
  el.method.onchange();
  assert.match(el.error.textContent, /Second hash modulus/);
  el.method.value = 'linear';
  el.method.onchange();
  assert.equal(el.error.textContent, '');
});

test('hash table route keeps its iframe when switching pages', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const start = html.indexOf('<script>\n  const sources = {') + '<script>\n'.length;
  assert.ok(start >= '<script>\n'.length);
  const script = html.slice(start, html.indexOf('</script>', start));
  const frames = [];
  const links = ['#red-black', '#heaps', '#hash-table', '#tree-checker', '#asymptotic'].map(hash => ({
    hash, setAttribute() {}, removeAttribute() {}
  }));
  const document = {
    createElement: () => ({}),
    getElementById: () => ({ append(frame) { frames.push(frame); } }),
    querySelectorAll: () => links
  };
  const location = { hash: '#hash-table' };
  const window = { addEventListener(event, callback) { this[event] = callback; } };
  vm.runInNewContext(script, { document, location, window });
  assert.equal(frames[0].src, 'hash-table.html');
  assert.equal(frames[0].title, 'Hash table');
  location.hash = '#heaps';
  window.hashchange();
  assert.equal(frames[0].hidden, true);
  location.hash = '#hash-table';
  window.hashchange();
  assert.equal(frames.length, 2);
  assert.equal(frames[0].hidden, false);
  location.hash = '#tree-checker';
  window.hashchange();
  assert.equal(frames[2].src, 'tree-checker.html');
  assert.equal(frames[2].title, 'Red-black tree checker');
  assert.equal(frames[0].hidden, true);
  location.hash = '#asymptotic';
  window.hashchange();
  assert.equal(frames[3].src, 'asymptotic.html');
  assert.equal(frames[3].title, 'Big O analysis');
});
