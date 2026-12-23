'use strict';

const $ = id => document.getElementById(id);

function partition(values, pivotIndex, scheme) {
  const array = values.slice();
  const pivot = array[pivotIndex];
  const steps = [];
  function record(message) {
    steps.push(message + ' [' + array.join(', ') + ']');
  }
  function swap(i, j) {
    [array[i], array[j]] = [array[j], array[i]];
  }

  record('Selected pivot ' + pivot + ' at position ' + (pivotIndex + 1) + '.');
  const destination = scheme === 'lomuto' ? array.length - 1 : 0;
  if (pivotIndex !== destination) {
    swap(pivotIndex, destination);
    record('Move the pivot to position ' + (destination + 1) + '.');
  }

  if (array.length === 1) {
    record('A single value is already partitioned.');
    return { array, pivot, boundary: 0, steps };
  }

  if (scheme === 'lomuto') {
    let boundary = 0;
    for (let scan = 0; scan < array.length - 1; scan++) {
      if (array[scan] <= pivot) {
        const value = array[scan];
        if (scan !== boundary) swap(scan, boundary);
        record(value + ' <= ' + pivot + '; put it in the left partition at position ' + (boundary + 1) + '.');
        boundary++;
      } else {
        record(array[scan] + ' > ' + pivot + '; leave it on the right.');
      }
    }
    swap(boundary, array.length - 1);
    record('Place the pivot at position ' + (boundary + 1) + '.');
    return { array, pivot, boundary, steps };
  }

  let left = -1;
  let right = array.length;
  while (true) {
    do { left++; } while (array[left] < pivot);
    do { right--; } while (array[right] > pivot);
    if (left >= right) {
      record('Scans meet or cross; the boundary is after position ' + (right + 1) + '.');
      return { array, pivot, boundary: right, steps };
    }
    const leftValue = array[left];
    const rightValue = array[right];
    swap(left, right);
    record('Swap ' + leftValue + ' at position ' + (left + 1) + ' with ' + rightValue + ' at position ' + (right + 1) + '.');
  }
}

function partitionTree(values, pivotIndex, scheme, recursive) {
  const node = { values: values.slice(), result: null, children: [] };
  if (values.length < 2) {
    node.sorted = values.slice();
    return node;
  }
  const result = partition(values, pivotIndex, scheme);
  node.result = result;
  const leftEnd = scheme === 'lomuto' ? result.boundary : result.boundary + 1;
  const rightStart = result.boundary + 1;
  const sides = [result.array.slice(0, leftEnd), result.array.slice(rightStart)];
  node.children = sides.map(side => recursive
    ? partitionTree(side, side.length - 1, scheme, true)
    : { values: side, result: null, children: [], sorted: side.slice() });
  node.sorted = scheme === 'lomuto'
    ? node.children[0].sorted.concat([result.pivot], node.children[1].sorted)
    : node.children[0].sorted.concat(node.children[1].sorted);
  return node;
}

function drawTree(node, scheme) {
  function drawNode(branch, label) {
    const item = document.createElement('li');
    const box = document.createElement('div');
    box.className = 'tree-node';
    const caption = document.createElement('p');
    caption.className = 'tree-label';
    caption.textContent = label;
    const values = document.createElement('p');
    values.textContent = '[' + branch.values.join(', ') + ']';
    box.appendChild(caption);
    box.appendChild(values);
    if (branch.result) {
      const pivot = document.createElement('p');
      pivot.className = 'tree-pivot';
      pivot.textContent = (scheme === 'lomuto' ? 'Fixed pivot: ' : 'Pivot for split: ') + branch.result.pivot;
      box.appendChild(pivot);
    }
    item.appendChild(box);
    if (branch.children.length) {
      const children = document.createElement('ul');
      children.className = 'tree-children';
      children.appendChild(drawNode(branch.children[0], 'Left partition'));
      children.appendChild(drawNode(branch.children[1], 'Right partition'));
      item.appendChild(children);
    }
    return item;
  }
  $('tree').replaceChildren(drawNode(node, 'Input'));
}

function clearResult() {
  $('result').hidden = true;
  $('error').textContent = '';
}

$('partition-form').onsubmit = event => {
  event.preventDefault();
  clearResult();
  const text = $('values').value.trim();
  if (!/^[+-]?\d+(?:(?:\s*,\s*|\s+)[+-]?\d+)*$/.test(text)) {
    $('error').textContent = 'Enter integers separated by commas or spaces.';
    return;
  }
  const values = text.split(/\s*,\s*|\s+/).map(Number);
  if (values.length > 100 || values.some(value => !Number.isSafeInteger(value))) {
    $('error').textContent = 'Enter at most 100 safe integers.';
    return;
  }
  const pivotText = $('pivot').value.trim();
  const pivotPosition = Number(pivotText);
  if (!/^\d+$/.test(pivotText) || !Number.isSafeInteger(pivotPosition) || pivotPosition < 1 || pivotPosition > values.length) {
    $('error').textContent = 'Choose a pivot position from 1 to ' + values.length + '.';
    return;
  }
  const scheme = $('scheme').value;
  if (scheme !== 'lomuto' && scheme !== 'hoare') {
    $('error').textContent = 'Choose a valid partition scheme.';
    return;
  }
  const mode = $('mode').value;
  if (mode !== 'single' && mode !== 'full') {
    $('error').textContent = 'Choose a valid drawing mode.';
    return;
  }
  const tree = partitionTree(values, pivotPosition - 1, scheme, mode === 'full');
  const result = tree.result;
  $('result-heading').textContent = mode === 'full' ? 'Sorted array' : 'Partitioned array';
  $('array').textContent = '[' + (mode === 'full' ? tree.sorted : result ? result.array : values).join(', ') + ']';
  if (values.length === 1) {
    $('summary').textContent = 'One value; no split is needed.';
  } else if (mode === 'full') {
    $('summary').textContent = 'First pivot: ' + result.pivot + '. Later partitions use their last value as pivot.';
  } else if (scheme === 'lomuto') {
    $('summary').textContent = 'Pivot ' + result.pivot + ' is at position ' + (result.boundary + 1) + '. Left values are <= pivot; right values are > pivot.';
  } else {
    $('summary').textContent = 'Boundary after position ' + (result.boundary + 1) + '. Left values are <= ' + result.pivot + '; right values are >= ' + result.pivot + '.';
  }
  drawTree(tree, scheme);
  const items = (result ? result.steps : ['A single value is already partitioned.']).map(step => {
    const item = document.createElement('li');
    item.textContent = step;
    return item;
  });
  $('steps').replaceChildren(...items);
  $('result').hidden = false;
};

for (const id of ['values', 'pivot', 'scheme', 'mode']) {
  $(id).oninput = clearResult;
  $(id).onchange = clearResult;
}
$('example').onclick = () => {
  $('values').value = '8, 3, 7, 4, 9, 2, 6';
  $('pivot').value = '4';
  clearResult();
};
