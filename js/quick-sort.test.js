'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function setup() {
  const ids = ['partition-form', 'values', 'scheme', 'mode', 'pivot', 'error', 'result', 'result-heading', 'array', 'summary', 'tree', 'steps', 'example'];
  const element = () => ({
    value: '', textContent: '', hidden: false, children: [],
    appendChild(child) { this.children.push(child); },
    replaceChildren(...children) { this.children = children; }
  });
  const elements = Object.fromEntries(ids.map(id => [id, element()]));
  elements.scheme.value = 'lomuto';
  elements.mode.value = 'single';
  elements.pivot.value = '1';
  const document = { getElementById: id => elements[id], createElement: element };
  const context = vm.createContext({ document });
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'quick-sort.js'), 'utf8'), context);
  return { elements, partition: context.partition, partitionTree: context.partitionTree };
}

function submit(elements) {
  let prevented = false;
  elements['partition-form'].onsubmit({ preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
}

test('both schemes partition every small array around each selected pivot', () => {
  const { partition } = setup();
  for (let length = 1; length <= 6; length++) {
    for (let encoding = 0; encoding < 3 ** length; encoding++) {
      let n = encoding;
      const input = Array.from({ length }, () => {
        const value = n % 3 - 1;
        n = Math.floor(n / 3);
        return value;
      });
      for (let pivotIndex = 0; pivotIndex < length; pivotIndex++) {
        for (const scheme of ['lomuto', 'hoare']) {
          const result = partition(input, pivotIndex, scheme);
          const output = Array.from(result.array);
          const pivot = input[pivotIndex];
          assert.deepEqual(output.slice().sort(), input.slice().sort());
          assert.equal(result.pivot, pivot);
          assert.ok(result.steps.length);
          if (scheme === 'lomuto') {
            assert.equal(output[result.boundary], pivot);
            assert.ok(output.slice(0, result.boundary).every(value => value <= pivot));
            assert.ok(output.slice(result.boundary + 1).every(value => value > pivot));
          } else if (length > 1) {
            assert.ok(result.boundary >= 0 && result.boundary < length - 1);
            assert.ok(output.slice(0, result.boundary + 1).every(value => value <= pivot));
            assert.ok(output.slice(result.boundary + 1).every(value => value >= pivot));
          }
        }
      }
    }
  }
});

test('complete partition trees sort and show each actual split for both schemes', () => {
  const { partitionTree, partition } = setup();
  for (let length = 1; length <= 6; length++) {
    for (let encoding = 0; encoding < 3 ** length; encoding++) {
      let n = encoding;
      const input = Array.from({ length }, () => {
        const value = n % 3 - 1;
        n = Math.floor(n / 3);
        return value;
      });
      for (let pivot = 0; pivot < length; pivot++) {
        for (const scheme of ['lomuto', 'hoare']) {
          const tree = partitionTree(input, pivot, scheme, true);
          assert.deepEqual(Array.from(tree.sorted), input.slice().sort((a, b) => a - b));
          function check(node, pivotIndex) {
            if (node.values.length < 2) {
              assert.equal(node.result, null);
              assert.equal(node.children.length, 0);
              return;
            }
            const result = partition(node.values, pivotIndex, scheme);
            assert.equal(node.result.pivot, node.values[pivotIndex]);
            const leftEnd = result.boundary + (scheme === 'hoare' ? 1 : 0);
            assert.deepEqual(Array.from(node.children[0].values), Array.from(result.array.slice(0, leftEnd)));
            assert.deepEqual(Array.from(node.children[1].values), Array.from(result.array.slice(result.boundary + 1)));
            for (const child of node.children) check(child, child.values.length - 1);
          }
          check(tree, pivot);
        }
      }
    }
  }
});

test('UI partitions once, explains the scheme, and clears stale results on edits', () => {
  const { elements: el } = setup();
  el.example.onclick();
  assert.equal(el.pivot.value, '4');
  submit(el);
  assert.equal(el.result.hidden, false);
  assert.equal(el.array.textContent, '[3, 2, 4, 6, 9, 8, 7]');
  assert.match(el.summary.textContent, /Pivot 4 is at position 3/);
  assert.equal(el.tree.children.length, 1);
  assert.equal(el.tree.children[0].children[1].children.length, 2);
  assert.ok(el.steps.children.length > 1);
  el.scheme.value = 'hoare';
  el.scheme.onchange();
  assert.equal(el.result.hidden, true);
  submit(el);
  assert.equal(el.array.textContent, '[2, 3, 7, 8, 9, 4, 6]');
  assert.match(el.summary.textContent, /Boundary after position 2/);
  el.values.value = '7';
  el.pivot.value = '1';
  submit(el);
  assert.equal(el.summary.textContent, 'One value; no split is needed.');
});

test('complete mode draws all levels and preserves first pivot selection', () => {
  const { elements: el } = setup();
  el.values.value = '2 4 5 8 2 3 1';
  el.pivot.value = '7';
  el.mode.value = 'full';
  for (const scheme of ['lomuto', 'hoare']) {
    el.scheme.value = scheme;
    submit(el);
    assert.equal(el['result-heading'].textContent, 'Sorted array');
    assert.equal(el.array.textContent, '[1, 2, 2, 3, 4, 5, 8]');
    assert.match(el.summary.textContent, /First pivot: 1/);
    assert.equal(el.tree.children.length, 1);
    assert.equal(el.tree.children[0].children[1].children.length, 2);
  }
  el.mode.onchange();
  assert.equal(el.result.hidden, true);
  el.mode.value = 'wrong';
  submit(el);
  assert.match(el.error.textContent, /drawing mode/);
});

test('invalid input produces an error without showing stale output', () => {
  const { elements: el } = setup();
  el.example.onclick();
  submit(el);
  for (const input of ['', '1,,2', '1.5', '9007199254740992', Array(101).fill('1').join(' ')]) {
    el.values.value = input;
    submit(el);
    assert.ok(el.error.textContent);
    assert.equal(el.result.hidden, true);
  }
  el.values.value = '1, 2';
  for (const pivot of ['', '0', '3', '1.5', '-1']) {
    el.pivot.value = pivot;
    submit(el);
    assert.match(el.error.textContent, /pivot position/);
  }
  el.pivot.value = '1';
  el.scheme.value = 'invalid';
  submit(el);
  assert.match(el.error.textContent, /partition scheme/);
});

test('quick sort route loads and retains its iframe', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const marker = '<script>\n  const sources = {';
  const start = html.indexOf(marker);
  assert.notEqual(start, -1);
  const script = html.slice(start + '<script>\n'.length, html.indexOf('</script>', start));
  const frames = [];
  const document = {
    createElement: () => ({}),
    getElementById: () => ({ append(frame) { frames.push(frame); } }),
    querySelectorAll: () => []
  };
  const location = { hash: '#quick-sort' };
  const window = { addEventListener(event, callback) { this[event] = callback; } };
  vm.runInNewContext(script, { document, location, window });
  assert.equal(frames[0].src, 'quick-sort.html');
  assert.equal(frames[0].title, 'Quick sort partition');
  location.hash = '#heaps';
  window.hashchange();
  location.hash = '#quick-sort';
  window.hashchange();
  assert.equal(frames.length, 2);
  assert.equal(frames[0].hidden, false);
});
