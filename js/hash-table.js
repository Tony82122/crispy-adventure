'use strict';

const $ = id => document.getElementById(id);
const exampleKeys = '12, 22, 32, 42, 15, 25, 35, 45';
let frames = [];
let position = 0;

function snapshot(table, message, active = null) {
  frames.push({ table: table.slice(), message, active });
}

function draw() {
  const frame = frames[position];
  const header = document.createElement('tr');
  const row = document.createElement('tr');
  frame.table.forEach((value, index) => {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = index;
    header.appendChild(th);
    const td = document.createElement('td');
    td.textContent = value === null ? '_' : value;
    if (index === frame.active) td.className = 'active';
    row.appendChild(td);
  });
  $('indices').replaceChildren(header);
  $('slots').replaceChildren(row);
  $('array').textContent = '[' + frame.table.map(value => value === null ? '_' : value).join(', ') + ']';
  $('message').textContent = frame.message;
  $('counter').textContent = 'Step ' + (position + 1) + ' of ' + frames.length;
  $('first').disabled = $('prev').disabled = position === 0;
  $('last').disabled = $('next').disabled = position === frames.length - 1;
}

function build() {
  const sizeText = $('size').value;
  const modulusText = $('modulus').value;
  const size = Number(sizeText);
  const modulus = Number(modulusText);
  const input = $('keys').value.trim();
  if (!sizeText || !Number.isInteger(size) || size < 1 || size > 100) {
    $('error').textContent = 'Table size must be an integer from 1 to 100.';
    return;
  }
  if (!modulusText || !Number.isInteger(modulus) || modulus < 1 || modulus > size) {
    $('error').textContent = 'Hash modulus must be an integer from 1 to the table size.';
    return;
  }
  if (!/^[+-]?\d+(?:(?:\s*,\s*|\s+)[+-]?\d+)*$/.test(input)) {
    $('error').textContent = 'Enter integer keys separated by commas or spaces.';
    return;
  }
  const keys = input.match(/[+-]?\d+/g).map(Number);
  if (keys.length > 100 || keys.some(key => !Number.isSafeInteger(key))) {
    $('error').textContent = 'Enter at most 100 safe integer keys.';
    return;
  }

  $('error').textContent = '';
  frames = [];
  const table = Array(size).fill(null);
  snapshot(table, 'Start with an empty table.');
  for (let keyIndex = 0; keyIndex < keys.length; keyIndex++) {
    const key = keys[keyIndex];
    if (table.includes(key)) {
      snapshot(table, key + ' is already in the table; duplicate ignored.', table.indexOf(key));
      continue;
    }
    const hash = ((key % modulus) + modulus) % modulus;
    let inserted = false;
    for (let i = 0; i < size; i++) {
      const index = (hash + i * i) % size;
      const calculation = '(' + hash + ' + ' + i + '²) mod ' + size + ' = ' + index;
      if (table[index] === null) {
        table[index] = key;
        snapshot(table, 'Insert ' + key + ': ' + calculation + '.', index);
        inserted = true;
        break;
      }
      snapshot(table, 'Collision for ' + key + ': ' + calculation + '; slot contains ' + table[index] + '.', index);
    }
    if (!inserted) {
      const remaining = keys.length - keyIndex - 1;
      snapshot(table, 'Cannot insert ' + key + ': its probe sequence has no empty slot.' +
        (remaining ? ' ' + remaining + ' remaining key' + (remaining === 1 ? ' was' : 's were') + ' not processed.' : ''));
      break;
    }
  }
  position = 0;
  draw();
}

$('build').onclick = build;
$('example').onclick = () => {
  $('size').value = '10';
  $('modulus').value = '2';
  $('keys').value = exampleKeys;
  build();
};
$('reset').onclick = () => {
  $('size').value = '10';
  $('modulus').value = '2';
  $('keys').value = '';
  $('error').textContent = '';
  frames = [];
  snapshot(Array(10).fill(null), 'Start with an empty table.');
  position = 0;
  draw();
};
$('first').onclick = () => { position = 0; draw(); };
$('prev').onclick = () => { if (position > 0) position--; draw(); };
$('next').onclick = () => { if (position < frames.length - 1) position++; draw(); };
$('last').onclick = () => { position = frames.length - 1; draw(); };
build();
