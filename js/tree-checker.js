'use strict';

function orderingIssues(root) {
  const issues = [];
  function visit(node, lower, upper) {
    if (!node) return;
    if (node.value <= lower || node.value >= upper) {
      issues.push('Node ' + node.value + ' violates binary search tree ordering.');
    }
    visit(node.left, lower, node.value);
    visit(node.right, node.value, upper);
  }
  visit(root, -Infinity, Infinity);
  return issues;
}

function validateTree(root) {
  const issues = [];
  if (!root) return issues;
  if (root.color !== 'black') issues.push('The root must be black.');
  issues.push(...orderingIssues(root));
  function visit(node) {
    if (!node) return 1;
    if (node.color === 'red' &&
      ((node.left && node.left.color === 'red') || (node.right && node.right.color === 'red'))) {
      issues.push('Red node ' + node.value + ' has a red child.');
    }
    const left = visit(node.left);
    const right = visit(node.right);
    if (left !== right) issues.push('Black heights differ at node ' + node.value + '.');
    return Math.max(left, right) + (node.color === 'black' ? 1 : 0);
  }
  visit(root);
  return issues;
}

if (typeof module !== 'undefined') module.exports = { validateTree };

if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id);
  let root = null;
  let nodes = [];

  function addNode(value, color, parent, side) {
    const node = { value, color, left: null, right: null, parent, side };
    if (parent) parent[side] = node;
    else root = node;
    nodes.push(node);
  }

  function draw() {
    const manual = $('placement').value === 'manual';
    $('parent-label').hidden = !manual;
    $('side-label').hidden = !manual;
    const parentSelect = $('parent');
    const selected = parentSelect.value;
    parentSelect.replaceChildren();
    if (!root) {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = 'Root';
      parentSelect.appendChild(option);
    } else {
      nodes.forEach((node, index) => {
        const option = document.createElement('option');
        option.value = String(index);
        option.textContent = node.value + ' (' + node.color + ')';
        parentSelect.appendChild(option);
      });
      if (nodes[Number(selected)] && selected !== '') parentSelect.value = selected;
    }
    parentSelect.disabled = !root || !manual;
    $('side').disabled = !root || !manual;
    $('undo').disabled = !root;

    const svg = $('tree');
    svg.replaceChildren();
    let order = 0, depthMax = 0;
    const positions = new Map(), edges = [];
    function layout(node, depth) {
      if (!node) return;
      layout(node.left, depth + 1);
      positions.set(node, { x: 65 + order++ * 100, y: 50 + depth * 95 });
      depthMax = Math.max(depthMax, depth);
      layout(node.right, depth + 1);
      for (const child of [node.left, node.right]) if (child) edges.push([node, child]);
    }
    layout(root, 0);
    const width = Math.max(400, order * 100 + 30);
    const height = Math.max(160, depthMax * 95 + 100);
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.style.width = width + 'px';
    function element(tag, attrs, text) {
      const item = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const [key, value] of Object.entries(attrs)) item.setAttribute(key, value);
      if (text !== undefined) item.textContent = text;
      svg.appendChild(item);
    }
    if (!root) element('text', { x: 200, y: 80, 'text-anchor': 'middle', fill: '#526477' }, 'Tree is empty');
    for (const [parent, child] of edges) {
      const a = positions.get(parent), b = positions.get(child);
      element('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: '#9baac0', 'stroke-width': 2 });
    }
    for (const [node, pos] of positions) {
      element('circle', { cx: pos.x, cy: pos.y, r: 28, fill: node.color === 'red' ? '#c82d46' : '#202c3f' });
      element('text', { x: pos.x, y: pos.y + 5, 'text-anchor': 'middle', fill: 'white', 'font-size': String(node.value).length > 6 ? 9 : 14 }, String(node.value));
      element('text', { x: pos.x, y: pos.y + 45, 'text-anchor': 'middle', fill: '#526477', 'font-size': 12 }, node.color === 'red' ? 'R' : 'B');
    }
    const issues = validateTree(root);
    $('verdict').textContent = !root ? 'Enter a root to begin.' : issues.length ? 'Invalid red-black tree' : 'Valid red-black tree';
    $('verdict').className = !root ? '' : issues.length ? 'invalid' : 'valid';
    $('issues').replaceChildren(...issues.map(issue => {
      const li = document.createElement('li');
      li.textContent = issue;
      return li;
    }));
  }

  function submitNode(color) {
    const input = $(color + '-value');
    const text = input.value.trim(), value = Number(text);
    if (!/^[+-]?\d+$/.test(text) || !Number.isSafeInteger(value)) {
      $('error').textContent = 'Enter one safe integer value.';
      return;
    }
    if (nodes.some(node => node.value === value)) {
      $('error').textContent = 'That value already exists; duplicate values are not allowed.';
      return;
    }
    if (nodes.length >= 100) {
      $('error').textContent = 'The checker supports at most 100 nodes.';
      return;
    }
    const placement = $('placement').value;
    if (!['automatic', 'manual'].includes(placement)) {
      $('error').textContent = 'Select a valid placement mode.';
      return;
    }
    let parent = null, side = null;
    if (root && placement === 'automatic') {
      if (orderingIssues(root).length) {
        $('error').textContent = 'Automatic placement requires a tree with valid search-tree ordering. Use manual placement or reset the tree.';
        return;
      }
      let current = root;
      while (current) {
        parent = current;
        side = value < current.value ? 'left' : 'right';
        current = current[side];
      }
    } else if (root) {
      const parentIndex = $('parent').value;
      parent = parentIndex !== '' ? nodes[Number(parentIndex)] : null;
      side = $('side').value;
      if (!parent || !['left', 'right'].includes(side)) {
        $('error').textContent = 'Select a valid parent and position.';
        return;
      }
    }
    if (parent && parent[side]) {
      $('error').textContent = 'That position is already occupied. Choose another position.';
      return;
    }
    addNode(value, color, parent, side);
    input.value = '';
    $('error').textContent = '';
    draw();
  }
  for (const color of ['red', 'black']) {
    $(color + '-form').onsubmit = event => {
      event.preventDefault();
      submitNode(color);
    };
  }
  $('placement').onchange = () => {
    $('error').textContent = '';
    draw();
  };
  $('undo').onclick = () => {
    const node = nodes.pop();
    if (!node) return;
    if (node.parent) node.parent[node.side] = null;
    else root = null;
    $('error').textContent = '';
    draw();
  };
  $('reset').onclick = () => {
    root = null;
    nodes = [];
    $('red-value').value = '';
    $('black-value').value = '';
    $('error').textContent = '';
    draw();
  };
  $('example').onclick = () => {
    $('placement').value = 'manual';
    root = null;
    nodes = [];
    addNode(44, 'black', null, null);
    addNode(14, 'red', nodes[0], 'left');
    addNode(59, 'red', nodes[0], 'right');
    addNode(11, 'black', nodes[1], 'left');
    addNode(18, 'black', nodes[1], 'right');
    addNode(50, 'black', nodes[2], 'left');
    addNode(79, 'black', nodes[2], 'right');
    addNode(30, 'black', nodes[5], 'right');
    addNode(63, 'red', nodes[6], 'left');
    $('red-value').value = '';
    $('black-value').value = '';
    $('error').textContent = '';
    draw();
  };
  draw();
}
