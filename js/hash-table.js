'use strict';

const $ = id => document.getElementById(id);
const exampleKeys = '12, 22, 32, 42, 15, 25, 35, 45';
function draw(table, message) {
  const header = document.createElement('tr');
  const row = document.createElement('tr');
  table.forEach((value, index) => {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = index;
    header.appendChild(th);
    const td = document.createElement('td');
    td.textContent = value === null ? '_' : value;
    row.appendChild(td);
  });
  $('indices').replaceChildren(header);
  $('slots').replaceChildren(row);
  $('array').textContent = '[' + table.map(value => value === null ? '_' : value).join(', ') + ']';
  $('message').textContent = message;
  $('result').hidden = false;
}

function showError(message) {
  $('error').textContent = message;
  $('result').hidden = true;
}

function build() {
  const sizeText = $('size').value;
  const modulusText = $('modulus').value;
  const secondModulusText = $('second-modulus').value;
  const method = $('method').value;
  const size = Number(sizeText);
  const modulus = Number(modulusText);
  const secondModulus = Number(secondModulusText);
  const input = $('keys').value.trim();
  if (!sizeText || !Number.isInteger(size) || size < 1 || size > 100) {
    showError('Table size must be an integer from 1 to 100.');
    return;
  }
  if (!modulusText || !Number.isInteger(modulus) || modulus < 1 || modulus > size) {
    showError('Hash modulus must be an integer from 1 to the table size.');
    return;
  }
  if (!['linear', 'quadratic', 'double'].includes(method)) {
    showError('Choose a valid probing method.');
    return;
  }
  if (method === 'double' && (!secondModulusText || !Number.isInteger(secondModulus) || secondModulus < 1 || secondModulus > 100)) {
    showError('Second hash modulus must be an integer from 1 to 100.');
    return;
  }
  if (input && !/^[+-]?\d+(?:(?:\s*,\s*|\s+)[+-]?\d+)*\s*,?$/.test(input)) {
    showError('Enter integer keys separated by commas or spaces.');
    return;
  }
  const keys = input ? input.match(/[+-]?\d+/g).map(Number) : [];
  if (keys.length > 100 || keys.some(key => !Number.isSafeInteger(key))) {
    showError('Enter at most 100 safe integer keys.');
    return;
  }

  $('error').textContent = '';
  const table = Array(size).fill(null);
  let message = keys.length ? 'All keys inserted.' : 'Enter keys to populate the table.';
  let duplicates = 0;
  for (let keyIndex = 0; keyIndex < keys.length; keyIndex++) {
    const key = keys[keyIndex];
    if (table.includes(key)) {
      duplicates++;
      continue;
    }
    const hash = ((key % modulus) + modulus) % modulus;
    const step = method === 'double' ? 1 + ((key % secondModulus) + secondModulus) % secondModulus : 1;
    let inserted = false;
    for (let i = 0; i < size; i++) {
      const offset = method === 'quadratic' ? i * i : i * step;
      const index = (hash + offset) % size;
      if (table[index] === null) {
        table[index] = key;
        inserted = true;
        break;
      }
    }
    if (!inserted) {
      const remaining = keys.length - keyIndex - 1;
      message = 'Cannot insert ' + key + ': its probe sequence has no empty slot.' +
        (remaining ? ' ' + remaining + ' remaining key' + (remaining === 1 ? ' was' : 's were') + ' not processed.' : '');
      break;
    }
  }
  if (duplicates) message += ' ' + duplicates + ' duplicate key' + (duplicates === 1 ? ' was' : 's were') + ' ignored.';
  draw(table, message);
}

$('method').onchange = () => {
  $('second-modulus-label').hidden = $('method').value !== 'double';
  build();
};
for (const id of ['size', 'modulus', 'second-modulus', 'keys']) $(id).oninput = build;
$('example').onclick = () => {
  $('method').value = 'quadratic';
  $('second-modulus-label').hidden = true;
  $('size').value = '10';
  $('modulus').value = '2';
  $('second-modulus').value = '7';
  $('keys').value = exampleKeys;
  build();
};
$('reset').onclick = () => {
  $('method').value = 'quadratic';
  $('second-modulus-label').hidden = true;
  $('size').value = '10';
  $('modulus').value = '2';
  $('second-modulus').value = '7';
  $('keys').value = '';
  build();
};
build();
