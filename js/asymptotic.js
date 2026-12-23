'use strict';
// Growth: (n!)^h * exp(e*n) * n^p * (log n)^q * (log log n)^r.
const G=(h=0,e=0,p=0,q=0,r=0)=>({h,e,p,q,r});
const keys=['h','e','p','q','r'];
function cmp(a,b){for(const k of keys){if(a[k]>b[k])return 1;if(a[k]<b[k])return -1;}return 0;}
function combine(a,b,sign=1){return G(...keys.map(k=>a[k]+sign*b[k]));}
function pow(a,x){return G(...keys.map(k=>a[k]*x));}
function latexToPlain(source) {
  let text = source.trim();
  for (const [open, close] of [['$$', '$$'], ['$', '$'], ['\\[', '\\]'], ['\\(', '\\)']]) {
    if (text.startsWith(open) && text.endsWith(close) && text.length >= open.length + close.length) {
      text = text.slice(open.length, -close.length).trim();
      break;
    }
  }
  let i = 0;
  const skipSpace = () => { while (i < text.length && /\s/.test(text[i])) i++; };
  function group() {
    skipSpace();
    if (text[i] !== '{') throw Error('Expected a LaTeX group in braces.');
    i++;
    const result = sequence(true);
    if (text[i] !== '}') throw Error('Unclosed LaTeX group.');
    i++;
    return result;
  }
  function sequence(inGroup = false) {
    let result = '';
    while (i < text.length && (!inGroup || text[i] !== '}')) {
      const char = text[i++];
      if (char === '}') throw Error('Unexpected closing brace.');
      if (char === '{') {
        i--;
        result += '(' + group() + ')';
      } else if (char === '\\') {
        const match = /^[a-zA-Z]+|^./.exec(text.slice(i));
        if (!match) throw Error('Incomplete LaTeX command.');
        const command = match[0];
        i += command.length;
        if (command === 'frac' || command === 'dfrac' || command === 'tfrac') {
          const numerator = group(), denominator = group();
          const simple = value => /^(?:n|\d+(?:\.\d+)?)$/.test(value.trim()) ? value.trim() : '(' + value + ')';
          result += simple(numerator) + '/' + simple(denominator);
        } else if (command === 'sqrt') {
          result += 'sqrt(' + group() + ')';
        } else if (command === 'cdot' || command === 'times') {
          result += '*';
        } else if (['left', 'right'].includes(command)) {
          continue;
        } else if (['log', 'ln'].includes(command)) {
          skipSpace();
          if (text[i] === '_') {
            if (command === 'ln') throw Error('A base is not supported on ln.');
            i++;
            skipSpace();
            let base;
            if (text[i] === '{') base = group().trim();
            else {
              const digits = /^\d+/.exec(text.slice(i));
              if (!digits) throw Error('Use a numeric logarithm base.');
              base = digits[0];
              i += base.length;
            }
            if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(base) || Number(base) <= 1) {
              throw Error('Logarithm base must be a constant greater than 1.');
            }
          }
          skipSpace();
          if (text[i] === 'n' && !/[a-zA-Z]/.test(text[i + 1] || '')) {
            i++;
            if (/^\s*(?:\^|[⁰¹²³⁴⁵⁶⁷⁸⁹])/.test(text.slice(i))) {
              throw Error('Use explicit parentheses for logarithm powers, e.g. (log(n))^2.');
            }
            result += command + '(n)';
          } else {
            result += command;
          }
        } else if ([',', ';', '!', 'quad', 'qquad', ' '].includes(command)) {
          result += ' ';
        } else {
          throw Error('Unsupported LaTeX command: \\' + command + '.');
        }
      } else if (char === '^') {
        skipSpace();
        if (text[i] === '{') {
          const exponent = group().trim();
          const fraction = /^\(?\s*(\d+(?:\.\d+)?)\s*\)?\s*\/\s*\(?\s*(\d+(?:\.\d+)?)\s*\)?$/.exec(exponent);
          result += exponent === 'n' ? '^n' : '^(' + (fraction ? fraction[1] + '/' + fraction[2] : exponent) + ')';
        } else {
          result += '^';
        }
      } else {
        result += char;
      }
    }
    return result;
  }
  return sequence();
}
function normalize(s){return latexToPlain(s).replace(/[−–]/g,'-').replace(/[×·]/g,'*').replace(/÷/g,'/').replace(/√/g,'sqrt').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,m=>'^'+[...m].map(c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join('')).replace(/\*\*/g,'^').trim();}
function parse(source){let tokens=[],s=normalize(source),i=0;while(i<s.length){if(/\s/.test(s[i])){i++;continue;}let m=/^(?:\d+(?:\.\d+)?|\.\d+)/.exec(s.slice(i));if(m){tokens.push(m[0]);i+=m[0].length;continue;}m=/^(?:sqrt|log|ln|n)/.exec(s.slice(i));if(m){tokens.push(m[0]);i+=m[0].length;continue;}if('()+*/^-!'.includes(s[i])){tokens.push(s[i++]);continue;}throw Error('Unsupported input near '+s.slice(i)+'.');}if(!tokens.length)throw Error('Enter a function.');let j=0;const peek=()=>tokens[j],take=()=>tokens[j++],expect=t=>{if(take()!==t)throw Error('Expected '+t+'.');},num=t=>/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(t??'');
 function exponent(){let bracket=peek()==='(';if(bracket)take();let sign=1;if(peek()==='-'){take();sign=-1;}let t=take();if(!num(t))throw Error('Use a numeric exponent, e.g. n^2 or n^(1/2).');let x=Number(t);if(bracket&&peek()==='/'){take();let d=take();if(!num(d)||Number(d)===0)throw Error('Invalid exponent denominator.');x/=Number(d);}if(bracket)expect(')');return sign*x;}
 function atom(){let t=take();if(t==='('){let v=sum();expect(')');return v;}if(t==='n'){if(peek()==='!'){take();return G(1);}return G(0,0,1);}if(t==='sqrt'){expect('(');let v=sum();expect(')');return pow(v,.5);}if(t==='log'||t==='ln'){expect('(');expect('n');expect(')');return G(0,0,0,1);}if(num(t)){let v=Number(t);if(!(v>0)&&v!==0)throw Error('Invalid constant.');if(v===0)throw Error('Use positive constants; zero terms are not supported.');if(peek()==='^'&&tokens[j+1]==='n'){take();take();return G(0,Math.log(v));}return G();}throw Error('Unsupported term '+(t??'(missing)')+'.');}
 function powered(){let v=atom();if(peek()==='^'){take();v=pow(v,exponent());}return v;}
 function product(){let v=powered();while(peek()==='*'||peek()==='/'||peek()==='n'||peek()==='sqrt'||peek()==='log'||peek()==='ln'||peek()==='('||num(peek())){let sign=1;if(peek()==='*'||peek()==='/')sign=take()==='/'?-1:1;v=combine(v,powered(),sign);}return v;}
 function sum(){let v=product();while(peek()==='+'){take();let b=product();if(cmp(b,v)>0)v=b;}return v;}
 let v=sum();if(j!==tokens.length)throw Error('Subtraction, cancellation, and this syntax are not supported.');if(!keys.every(k=>Number.isFinite(v[k])))throw Error('Expression is outside the supported range.');return v;}
function numText(x){return String(x);}
function format(g,symbolicPower=null){let factors=[];if(g.h)factors.push(g.h===1?'n!':`(n!)^(${numText(g.h)})`);if(g.e){let b=Math.exp(g.e);factors.push(Number.isFinite(b)&&b>0?`${numText(b)}^n`:`exp(${numText(g.e)}n)`);}if(g.p||symbolicPower)factors.push(symbolicPower?`n^(log_${symbolicPower.b}(${symbolicPower.a}))`:g.p===.5?'√n':g.p===1?'n':g.p===2?'n²':g.p===3?'n³':`n^(${numText(g.p)})`);if(g.q)factors.push(g.q===1?'log n':`(log n)^(${numText(g.q)})`);if(g.r)factors.push(g.r===1?'log log n':`(log log n)^(${numText(g.r)})`);return factors.join(' · ')||'1';}
function solve(input){let s=normalize(input),m=/^(?:T\s*\(\s*n\s*\)\s*=\s*)?(\d+(?:\.\d+)?\s*\*?\s*)?T\s*\(\s*n\s*\/\s*(\d+(?:\.\d+)?)\s*\)\s*\+\s*(.+)$/i.exec(s);if(m){let a=m[1]?Number(m[1].replace(/[\s*]/g,'')):1,b=Number(m[2]);if(!Number.isSafeInteger(a)||a<1||b<=1)throw Error('Master Theorem requires integer a ≥ 1 and b > 1.');let f=parse(m[3]);if(f.h||f.e||f.r)throw Error('This recurrence solver requires polynomial/logarithmic f(n).');let c=Math.log(a)/Math.log(b),delta=f.p-c,tolerance=64*Number.EPSILON*Math.max(1,Math.abs(f.p),Math.abs(c)),answer,caseText;if(delta < -tolerance){answer=G(0,0,c);caseText='Case 1: f(n) grows polynomially slower than n^(log_b a). Recursive work dominates.';}else if(delta > tolerance){answer=f;caseText='Case 3: f(n) grows polynomially faster than n^(log_b a). The polynomial/logarithmic form satisfies the regularity condition; work outside recursion dominates.';}else if(f.q>-1){answer=G(0,0,c,f.q+1);caseText='Equal polynomial powers: add one to the logarithm exponent.';}else if(f.q===-1){answer=G(0,0,c,0,1);caseText='Equal polynomial powers with 1/log n: the levels contribute a log log n factor.';}else{answer=G(0,0,c);caseText='Equal polynomial powers with log exponent below −1: the logarithmic level sum converges.';}return {g:answer,steps:[`a = ${a}; b = ${b}; f(n) ∈ Θ(${format(f)}).`,`log_${b}(${a}) = ${numText(c)}. Compare the power ${numText(f.p)} in f(n) with ${numText(c)}.`,caseText,`Therefore T(n) ∈ Θ(${format(answer)}).`]};}
 if(/\bT\s*\(/i.test(s.replace(/^(?:T|f)\s*\(\s*n\s*\)\s*=\s*/i,'')))throw Error('Use T(n)=aT(n/b)+f(n), e.g. T(n)=2T(n/4)+3n^2.');s=s.replace(/^(?:T|f)\s*\(\s*n\s*\)\s*=\s*/i,'');let g=parse(s);return {g,steps:['Ignore constant positive factors. In a positive sum, keep the fastest-growing term.','Products combine growth; fractions divide growth. For example, √(n²) = n because n is positive.',`The tight growth form is ${format(g)}. Thus O(${format(g)}), Ω(${format(g)}), and Θ(${format(g)}) all hold.`]};}

function analyseFunction(input) {
  const source = normalize(input).replace(/^(?:T|f)\s*\(\s*n\s*\)\s*=\s*/i, '');
  const result = solve(input);
  const terms = [];
  let start = 0, depth = 0;
  for (let i = 0; i <= source.length; i++) {
    if (source[i] === '(') depth++;
    else if (source[i] === ')') depth--;
    if (i === source.length || (source[i] === '+' && depth === 0)) {
      const text = source.slice(start, i).trim();
      terms.push({ text, growth: format(parse(text)) });
      start = i + 1;
    }
  }
  return { ...result, terms };
}

function analyseMaster(input) {
  const source = normalize(input);
  const match = /^(?:T\s*\(\s*n\s*\)\s*=\s*)?(\d+(?:\.\d+)?\s*\*?\s*)?T\s*\(\s*n\s*\/\s*(\d+(?:\.\d+)?)\s*\)\s*\+\s*(.+)$/i.exec(source);
  if (!match) throw Error('Use T(n) = aT(n/b) + f(n), e.g. T(n) = 2T(n/2) + n.');
  const result = solve(input);
  const a = match[1] ? Number(match[1].replace(/[\s*]/g, '')) : 1;
  const b = Number(match[2]);
  const c = Math.log(a) / Math.log(b);
  const symbolicPower = result.g.p === c && !Number.isInteger(c) ? { a, b } : null;
  if (symbolicPower) {
    result.steps[result.steps.length - 1] = 'Therefore T(n) ∈ Θ(' + format(result.g, symbolicPower) + ').';
  }
  return { ...result, symbolicPower };
}

if (typeof module !== 'undefined') module.exports = { parse, format, analyseFunction, analyseMaster };

if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id);
  let count = 0;
  function updateStatus() {
    $('status').textContent = count ? count + (count === 1 ? ' result.' : ' results.') : 'No results yet.';
  }
  function render() {
    const lines = $('expression').value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    $('input-status').className = '';
    if (!lines.length) {
      $('input-status').textContent = 'Enter one expression per line to see its analysis.';
      return;
    }
    if (lines.length > 50) {
      $('input-status').className = 'error';
      $('input-status').textContent = 'Enter at most 50 expressions at a time.';
      return;
    }
    const invalid = [], errors = [];
    lines.forEach(text => {
      try {
        const result = $('mode').value === 'master' ? analyseMaster(text) : analyseFunction(text);
        const bound = format(result.g, result.symbolicPower);
        const item = document.createElement('section');
        item.className = 'result-item';
        const title = document.createElement('h3');
        title.textContent = (++count) + '. ' + text;
        item.appendChild(title);
        const answer = document.createElement('p');
        answer.className = 'answer';
        answer.textContent = 'O(' + bound + ')   Ω(' + bound + ')   Θ(' + bound + ')';
        item.appendChild(answer);
        $('results').appendChild(item);
      } catch (error) {
        invalid.push(text);
        errors.push(text + ': ' + error.message);
      }
    });
    $('expression').value = invalid.join('\n');
    $('input-status').className = invalid.length ? 'error' : '';
    $('input-status').textContent = errors.join(' ');
    updateStatus();
  }
  function changeMode() {
    const master = $('mode').value === 'master';
    $('expression-label').textContent = master ? 'Recurrences T(n), one per line' : 'Functions T(n), one per line';
    $('expression').placeholder = master ? 'e.g. T(n) = 2T(n/2) + n' : 'e.g. 20sqrt(n) + n + 31/n';
    $('hint').textContent = master ? 'Press Enter to analyse. Use Shift+Enter for multiple recurrences, or paste supported LaTeX.' : 'Press Enter to analyse. Use Shift+Enter for multiple functions, or paste supported LaTeX.';
  }
  $('expression').onkeydown = event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
      event.preventDefault();
      render();
    }
  };
  $('mode').onchange = changeMode;
  $('example').onclick = () => {
    $('expression').value = $('mode').value === 'master' ? 'T(n) = 2T(n/2) + n' : '20sqrt(n) + n + 31/n';
    $('input-status').textContent = '';
  };
  $('clear').onclick = () => {
    $('results').replaceChildren();
    count = 0;
    $('input-status').textContent = '';
    updateStatus();
  };
  changeMode();
  updateStatus();
}
