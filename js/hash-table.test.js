'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function setup() {
  const ids = ['size', 'modulus', 'method', 'second-modulus', 'second-modulus-label', 'keys', 'example', 'reset', 'message', 'indices', 'slots', 'array', 'error', 'result'];
  const element = () => ({
    value: '', textContent: '', disabled: false, children: [],
    appendChild(child) { this.children.push(child); },
    replaceChildren(...children) { this.children = children; }
  });
  const elements = Object.fromEntries(ids.map(id => [id, element()]));
  elements.size.value = '10';
  elements.modulus.value = '2';
  elements.method.value = 'quadratic';
  elements['second-modulus'].value = '7';
  elements['second-modulus-label'].hidden = true;
  elements.keys.value = '12, 22, 32, 42, 15, 25, 35, 45';
  const document = { getElementById: id => elements[id], createElement: element };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'hash-table.js'), 'utf8'), { document });
  return elements;
}

test('displays the screenshot example immediately', () => {
  const el = setup();
  assert.equal(el.array.textContent, '[12, 22, 15, _, 32, 25, 45, 35, _, 42]');
  assert.equal(el.result.hidden, false);
});

test('duplicate and negative keys use non-negative hash values', () => {
  const el = setup();
  el.keys.value = '-1, 0, -1';
  el.keys.oninput();
  assert.equal(el.array.textContent, '[0, -1, _, _, _, _, _, _, _, _]');
  assert.match(el.message.textContent, /duplicate key was ignored/);
});

test('reports probe exhaustion even when other slots are empty', () => {
  const el = setup();
  el.size.value = '4';
  el.modulus.value = '1';
  el.keys.value = '1, 2, 3, 4';
  el.keys.oninput();
  assert.equal(el.array.textContent, '[1, 2, _, _]');
  assert.match(el.message.textContent, /Cannot insert 3/);
  assert.match(el.message.textContent, /1 remaining key was not processed/);
});

test('linear probing visits consecutive slots and wraps around', () => {
  const el = setup();
  el.method.value = 'linear';
  el.size.value = '5';
  el.modulus.value = '5';
  el.keys.value = '4, 9, 14';
  el.keys.oninput();
  assert.equal(el.array.textContent, '[9, 14, _, _, 4]');
});

test('double hashing uses the second hash for each key, including negative keys', () => {
  const el = setup();
  el.method.value = 'double';
  el.method.onchange();
  assert.equal(el['second-modulus-label'].hidden, false);
  el.size.value = '7';
  el.modulus.value = '1';
  el['second-modulus'].value = '5';
  el.keys.value = '0, 7, 14, -1';
  el.keys.oninput();
  assert.equal(el.array.textContent, '[0, -1, _, 7, _, 14, _]');
  el.method.value = 'linear';
  el.method.onchange();
  assert.equal(el['second-modulus-label'].hidden, true);
});

test('double hashing reports an exhausted probe cycle with empty slots', () => {
  const el = setup();
  el.method.value = 'double';
  el.size.value = '4';
  el.modulus.value = '1';
  el['second-modulus'].value = '2';
  el.keys.value = '1, 3, 5';
  el.keys.oninput();
  assert.equal(el.array.textContent, '[1, _, 3, _]');
  assert.match(el.message.textContent, /Cannot insert 5/);
});

test('second hash modulus is validated only for double hashing', () => {
  const el = setup();
  el['second-modulus'].value = '0';
  el.method.value = 'double';
  el.method.onchange();
  assert.match(el.error.textContent, /Second hash modulus/);
  assert.equal(el.result.hidden, true);
  el.method.value = 'linear';
  el.method.onchange();
  assert.equal(el.error.textContent, '');
  el.example.onclick();
  assert.equal(el.method.value, 'quadratic');
  assert.equal(el['second-modulus'].value, '7');
  assert.equal(el['second-modulus-label'].hidden, true);
});

test('invalid inputs hide stale results and reset restores an empty table', () => {
  const el = setup();
  const previous = el.array.textContent;
  for (const [size, modulus, keys] of [
    ['0', '1', '1'], ['10', '11', '1'], ['10', '2', '1,,2'],
    ['10', '2', '9007199254740992']
  ]) {
    el.size.value = size;
    el.modulus.value = modulus;
    el.keys.value = keys;
    el.keys.oninput();
    assert.notEqual(el.error.textContent, '');
    assert.equal(el.result.hidden, true);
  }
  el.reset.onclick();
  assert.equal(el.error.textContent, '');
  assert.equal(el.keys.value, '');
  assert.equal(el.array.textContent, '[_, _, _, _, _, _, _, _, _, _]');
  assert.equal(el.result.hidden, false);
  el.example.onclick();
  assert.equal(el.array.textContent, previous);
});

test('all settings update results immediately and accept a trailing comma while typing', () => {
  const el = setup();
  el.keys.value = '1,';
  el.keys.oninput();
  assert.equal(el.array.textContent, '[_, 1, _, _, _, _, _, _, _, _]');
  el.size.value = '4';
  el.size.oninput();
  assert.equal(el.array.textContent, '[_, 1, _, _]');
  el.modulus.value = '1';
  el.modulus.oninput();
  assert.equal(el.array.textContent, '[1, _, _, _]');
  el.keys.value = '1, 3';
  el.keys.oninput();
  el.method.value = 'double';
  el.method.onchange();
  assert.equal(el.array.textContent, '[1, _, _, _]');
  assert.match(el.message.textContent, /Cannot insert 3/);
  el['second-modulus'].value = '2';
  el['second-modulus'].oninput();
  assert.equal(el.array.textContent, '[1, _, 3, _]');
  el['second-modulus'].value = '1';
  el['second-modulus'].oninput();
  assert.equal(el.array.textContent, '[1, 3, _, _]');
  el.keys.value = '';
  el.keys.oninput();
  assert.equal(el.error.textContent, '');
  assert.equal(el.array.textContent, '[_, _, _, _]');
});

test('hash table route keeps its iframe when switching pages', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const start = html.indexOf('<script>\n  const sources = {') + '<script>\n'.length;
  assert.ok(start >= '<script>\n'.length);
  const script = html.slice(start, html.indexOf('</script>', start));
  const frames = [];
  const links = ['#red-black', '#heaps', '#hash-table', '#asymptotic'].map(hash => ({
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
});
