'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const input = $('pairs');
  const buttons = [...document.querySelectorAll('[data-mode]')];
  const samples = [-.6, -.3, 0, .3, .6, .3, 0, -.3];
  const examples = {
    offset: [x => x + .3, 'Every prediction is 0.3 higher. The curves move together, but this bias reduces agreement.'],
    scale: [x => x / 2, 'The prediction has half the amplitude. Pearson’s r stays at 1 while CCC drops to 0.8.'],
    delay: [(_, i) => samples[(i + samples.length - 1) % samples.length], 'A one-step delay wraps the last value to the start. Both curves have the same mean and spread, but their peaks no longer line up.'],
    match: [x => x, 'The two curves coincide at every step. Both agreement and linear correlation reach 1.']
  };
  let mode;
  function readPairs() {
    const text = input.value.trim();
    if (!text) throw Error('Enter at least two pairs or choose an example.');
    if (text.length > 4000000) throw Error('Use up to 4 million characters. For larger data, use the Python script below.');
    const lines = text.split(/\r?\n/);
    if (lines.length < 2) throw Error('Enter at least two pairs, one per line.');
    if (lines.length > 100000) throw Error('Use up to 100,000 rows. For longer sequences, use the Python script below.');
    const number = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
    return lines.map((line,i) => {
      const fields = line.includes(',') ? line.split(',').map(s => s.trim()) :
        line.includes('\t') ? line.split('\t').map(s => s.trim()) : line.trim().split(/\s+/);
      if (fields.length !== 2 || fields.some(s => !number.test(s) || !Number.isFinite(Number(s)))) {
        throw Error('Row '+(i+1)+' needs two finite numbers. Remove headers and any rows with missing values.');
      }
      const [x,y] = fields.map(Number);
      if (Math.abs(x)>1) throw Error('Row '+(i+1)+' has an annotation outside [−1, 1]. Check for a missing label.');
      if (Math.abs(y)>1e100) throw Error('Row '+(i+1)+' has an extreme prediction. Check the units before comparing.');
      return [x,y];
    });
  }

  function score(rows) {
    // Center on the first pair before summing, so a constant series has exact zero variance.
    const [a,b] = rows[0];
    const n = rows.length;
    let dx=0, dy=0;
    for (const [x,y] of rows) { dx += x-a; dy += y-b; }
    dx /= n; dy /= n;
    let xx=0, yy=0, xy=0;
    for (const [x,y] of rows) {
      const u = x-a-dx, v = y-b-dy;
      xx += u*u; yy += v*v; xy += u*v;
    }
    const bias = (b-a)+(dy-dx);
    const denom = xx+yy+n*bias*bias;
    const ccc = denom ? 2*xy/denom : null;
    const r = xx && yy ? xy / (Math.sqrt(xx)*Math.sqrt(yy)) : null;
    return {ccc, r, bias};
  }

  function plot(rows) {
    const svg = $('plot');
    const n = rows.length;
    let bound=1;
    for (const [,y] of rows) bound = Math.max(bound, Math.abs(y));
    const last = n-1;
    const shown = Math.min(n, 600);
    const x = i => 62 + i/last*426;
    const y = v => 86 - 70*(v/bound);
    const axis = bound===1 ? '1' : (bound>=100 ? bound.toExponential(0) : Number(bound.toPrecision(3)));
    const elements = [[1,axis],[0,0],[-1,'−'+axis]].map(([v,label]) =>
      '<line x1="62" x2="488" y1="'+y(v*bound)+'" y2="'+y(v*bound)+'" stroke="'+(v?'#c6d7d3':'#93aba6')+'"/>'+
      '<text x="54" y="'+(y(v*bound)+6)+'" text-anchor="end" font-size="17" fill="#475f6c">'+label+'</text>');
    for (let c=0;c<2;c++) {
      const points = Array.from({length:shown}, (_,j) => {
        const i = Math.round(j*last/(shown-1));
        return x(i).toFixed(2)+','+y(rows[i][c]).toFixed(2);
      });
      const color = c ? '#ac4c24' : '#00695c';
      elements.push('<polyline points="'+points.join(' ')+'" fill="none" stroke="'+color+'" stroke-width="3.3" stroke-linejoin="round" '+(c?'stroke-dasharray="8 6"':'')+'/>');
      if (n<=36) rows.forEach((pair,i) => elements.push('<circle cx="'+x(i)+'" cy="'+y(pair[c])+'" r="'+(c?4:5)+'" fill="'+color+'"/>'));
    }
    // Every interpolated value is either numeric or fixed markup.
    svg.innerHTML = elements.join('');
    svg.setAttribute('aria-label','Annotation and prediction over '+n+' time steps from left to right. Vertical limits plus and minus '+axis+'.');
    $('count').textContent = n.toLocaleString('en-US')+' pairs scored'+(n>shown?' · 600 sampled for plot':'');
    $('source').textContent = mode?'Synthetic example':'Your data';
    $('graph').hidden = false;
  }

  const format = x => x===null ? '—' : Math.abs(x)<.00005 ? '0.0000' : Math.abs(x)>999 ? x.toExponential(2) : x.toFixed(4);
  function select(name) {
    mode = name;
    buttons.forEach(button=>button.setAttribute('aria-pressed', String(button.dataset.mode===name)));
  }
  function reset(message) {
    $('ccc').textContent = $('pearson').textContent = $('bias').textContent = '—';
    $('message').textContent = message;
    $('graph').hidden = true;
    $('plot').replaceChildren();
    $('error').textContent = '';
    input.removeAttribute('aria-invalid');
  }
  function calculate() {
    reset('');
    let rows;
    try { rows = readPairs(); }
    catch(e) {
      $('error').textContent = e.message;
      input.setAttribute('aria-invalid','true');
      return;
    }
    const {ccc,r,bias} = score(rows);
    $('ccc').textContent = format(ccc);
    $('pearson').textContent = format(r);
    $('bias').textContent = format(bias);
    $('message').textContent = mode ? examples[mode][1] :
      ccc===null ? 'CCC and Pearson’s r are undefined. Both sequences are constant at the same value or below numerical precision.' :
      r===null ? 'One or both sequences are constant or below numerical precision. Pearson’s r is undefined.' :
      rows.some(([,y])=>Math.abs(y)>1) ? 'Predictions outside [−1, 1] are included. Check for missing values and confirm your evaluation protocol.' :
      'Positive mean error indicates overprediction on average. CCC measures how closely predictions agree with annotations.';
    plot(rows);
  }
  function example(name) {
    select(name);
    input.value = samples.map((x,i)=>x.toFixed(2)+', '+examples[name][0](x,i).toFixed(2)).join('\n');
    calculate();
  }
  buttons.forEach(button=>button.addEventListener('click',()=>example(button.dataset.mode)));
  $('calculate').addEventListener('click',calculate);
  $('clear').addEventListener('click',()=>{input.value=''; input.dispatchEvent(new Event('input')); input.focus();});
  input.addEventListener('input',()=>{ select(null); reset('Select Calculate CCC to score your pairs.'); });
  $('lab').hidden = false;
  example('offset');
})();
