'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function setup() {
  const ids = ['size', 'modulus', 'keys', 'build', 'example', 'reset', 'first', 'prev', 'next', 'last', 'counter', 'message', 'indices', 'slots', 'array', 'error'];
  const element = () => ({
    value: '', textContent: '', disabled: false, children: [],
    appendChild(child) { this.children.push(child); },
    replaceChildren(...children) { this.children = children; }
  });
  const elements = Object.fromEntries(ids.map(id => [id, element()]));
  elements.size.value = '10';
  elements.modulus.value = '2';
  elements.keys.value = '12, 22, 32, 42, 15, 25, 35, 45';
  const document = { getElementById: id => elements[id], createElement: element };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'hash-table.js'), 'utf8'), { document });
  return elements;
}

test('screenshot example and step navigation', () => {
  const el = setup();
  assert.equal(el.array.textContent, '[_, _, _, _, _, _, _, _, _, _]');
  assert.equal(el.prev.disabled, true);
  el.next.onclick();
  assert.match(el.message.textContent, /Insert 12/);
  el.last.onclick();
  assert.equal(el.array.textContent, '[12, 22, 15, _, 32, 25, 45, 35, _, 42]');
  assert.equal(el.next.disabled, true);
  el.first.onclick();
  assert.equal(el.array.textContent, '[_, _, _, _, _, _, _, _, _, _]');
});

test('duplicate and negative keys use non-negative hash values', () => {
  const el = setup();
  el.keys.value = '-1, 0, -1';
  el.build.onclick();
  el.last.onclick();
  assert.equal(el.array.textContent, '[0, -1, _, _, _, _, _, _, _, _]');
  assert.match(el.message.textContent, /duplicate ignored/);
});

test('reports probe exhaustion even when other slots are empty', () => {
  const el = setup();
  el.size.value = '4';
  el.modulus.value = '1';
  el.keys.value = '1, 2, 3, 4';
  el.build.onclick();
  el.last.onclick();
  assert.equal(el.array.textContent, '[1, 2, _, _]');
  assert.match(el.message.textContent, /Cannot insert 3/);
  assert.match(el.message.textContent, /1 remaining key was not processed/);
});

test('invalid inputs do not replace the previous visualization', () => {
  const el = setup();
  el.last.onclick();
  const previous = el.array.textContent;
  for (const [size, modulus, keys] of [
    ['0', '1', '1'], ['10', '11', '1'], ['10', '2', '1,,2'],
    ['10', '2', '9007199254740992'], ['10', '2', '']
  ]) {
    el.size.value = size;
    el.modulus.value = modulus;
    el.keys.value = keys;
    el.build.onclick();
    assert.notEqual(el.error.textContent, '');
    assert.equal(el.array.textContent, previous);
  }
  el.reset.onclick();
  assert.equal(el.error.textContent, '');
  assert.equal(el.keys.value, '');
  assert.equal(el.array.textContent, '[_, _, _, _, _, _, _, _, _, _]');
  el.example.onclick();
  el.last.onclick();
  assert.equal(el.array.textContent, previous);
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
