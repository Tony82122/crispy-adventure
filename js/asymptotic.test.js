'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { format, analyseFunction, analyseMaster } = require('./asymptotic');

test('analyses screenshot terms and dominant growth', () => {
  const result = analyseFunction('T(n) = 20sqrt(n) + n + 31/n');
  assert.deepEqual(result.terms.map(term => term.growth), ['√n', 'n', 'n^(-1)']);
  assert.equal(format(result.g), 'n');
});

test('handles parenthesised sums, fractions and unsupported input', () => {
  assert.equal(format(analyseFunction('(n^2+n)/n').g), 'n');
  assert.equal(analyseFunction('(n+1)*log(n) + 2').terms.length, 2);
  assert.throws(() => analyseFunction('n - n'), /not supported/);
  assert.throws(() => analyseFunction('0'), /zero terms/);
});

test('accepts LaTeX expressions, wrappers, powers, and nested fractions', () => {
  for (const [expression, expected] of [
    [String.raw`$20\sqrt{n} + n + \frac{31}{n}$`, 'n'],
    [String.raw`\[ \frac{n^{2} + n}{n} \]`, 'n'],
    [String.raw`\(\frac{\frac{n^2}{2}}{n}\)`, 'n'],
    [String.raw`n^{\frac{1}{2}} + \log_2 n`, '√n'],
    [String.raw`n^{2}\cdot\log_{2}(n)`, 'n² · log n'],
    [String.raw`\left(n+1\right)\times n`, 'n²'],
    [String.raw`2^{n} + \ln(n)`, '2^n']
  ]) assert.equal(format(analyseFunction(expression).g), expected, expression);
});

test('accepts LaTeX Master Theorem recurrences', () => {
  for (const expression of [
    String.raw`T(n)=2T(\frac{n}{2})+n`,
    String.raw`$$T\left(n\right)=2T\left(\dfrac{n}{2}\right)+n$$`
  ]) {
    const result = analyseMaster(expression);
    assert.equal(format(result.g, result.symbolicPower), 'n · log n');
  }
});

test('rejects unsupported or incomplete LaTeX without guessing', () => {
  for (const expression of [
    String.raw`\sin(n)`, String.raw`\frac{n}{`, String.raw`n^{n}`,
    String.raw`\log_{n} n`, String.raw`\log_{1} n`, String.raw`\sqrt[3]{n}`,
    String.raw`n^{-1`, String.raw`\frac{n}{0}`, String.raw`\log n^2`
  ]) assert.throws(() => analyseFunction(expression), undefined, expression);
});

test('solves Master Theorem cases and keeps non-integer critical exponent symbolic', () => {
  for (const [expression, expected] of [
    ['T(n)=2T(n/2)+1', 'n'],
    ['T(n)=2T(n/2)+n', 'n · log n'],
    ['T(n)=2T(n/2)+n^2', 'n²'],
    ['T(n)=2T(n/2)+n/log(n)', 'n · log log n']
  ]) {
    const result = analyseMaster(expression);
    assert.equal(format(result.g, result.symbolicPower), expected);
  }
  const result = analyseMaster('T(n)=3T(n/2)+n');
  assert.equal(format(result.g, result.symbolicPower), 'n^(log_2(3))');
  assert.match(result.steps.at(-1), /log_2\(3\)/);
  assert.throws(() => analyseMaster('n^2'), /Use T/);
  assert.throws(() => analyseMaster('T(n)=2T(n/1)+n'), /b > 1/);
});

test('analysed entries clear while results persist across batches and modes', () => {
  const ids = ['expression', 'mode', 'status', 'input-status', 'results', 'expression-label', 'hint', 'example', 'clear'];
  const el = () => ({ value: '', textContent: '', hidden: false, children: [],
    appendChild(child) { this.children.push(child); },
    replaceChildren(...children) { this.children = children; }
  });
  const elements = Object.fromEntries(ids.map(id => [id, el()]));
  elements.mode.value = 'function';
  const document = { getElementById: id => elements[id], createElement: el };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'asymptotic.js'), 'utf8'), { document });
  const result = index => elements.results.children[index];
  const answer = index => result(index).children.find(child => child.className === 'answer');
  const submit = () => {
    let prevented = false;
    elements.expression.onkeydown({ key: 'Enter', preventDefault() { prevented = true; } });
    assert.equal(prevented, true);
  };
  elements.example.onclick();
  submit();
  assert.match(answer(0).textContent, /Θ\(n\)/);
  assert.equal(result(0).children.length, 2);
  assert.equal(elements.expression.value, '');
  elements.expression.value = ['n', String.raw`\frac{n^2}{n}`, 'n - n', 'log(n)', 'n^2'].join('\n');
  submit();
  assert.equal(elements.results.children.length, 5);
  assert.match(answer(2).textContent, /Θ\(n\)/);
  assert.equal(elements.expression.value, 'n - n');
  assert.match(elements['input-status'].textContent, /n - n/);
  assert.match(answer(3).textContent, /Θ\(log n\)/);
  assert.match(answer(4).textContent, /Θ\(n²\)/);
  elements.mode.value = 'master';
  elements.mode.onchange();
  assert.equal(elements.results.children.length, 5);
  elements.expression.value = 'T(n)=2T(n/2)+n\ninvalid\nT(n)=2T(n/2)+n^2';
  submit();
  assert.equal(elements.results.children.length, 7);
  assert.match(answer(5).textContent, /Θ\(n · log n\)/);
  assert.equal(elements.expression.value, 'invalid');
  assert.match(answer(6).textContent, /Θ\(n²\)/);
  elements.expression.value = Array(51).fill('n').join('\n');
  submit();
  assert.match(elements['input-status'].textContent, /at most 50/);
  assert.equal(elements.results.children.length, 7);
  assert.equal(elements.expression.value.split('\n').length, 51);
  elements.clear.onclick();
  assert.equal(elements.results.children.length, 0);
  assert.equal(elements.expression.value.split('\n').length, 51);
  elements.expression.value = '\n  \n';
  submit();
  assert.match(elements['input-status'].textContent, /one expression per line/);
  let prevented = false;
  elements.expression.onkeydown({ key: 'Enter', shiftKey: true, preventDefault() { prevented = true; } });
  elements.expression.onkeydown({ key: 'Enter', isComposing: true, preventDefault() { prevented = true; } });
  assert.equal(prevented, false);
});
