(() => {
  const el = id => document.getElementById(id);
  // Scores only come from the four static rows below the plot.
  const methods = new Map(Array.from(el('scores').rows, row => {
    const name = row.cells[0].firstChild.textContent.trim();
    const label = row.cells[0].querySelector('small') ? name + ' (reimplemented)' : name;
    return [name, {name, label, scores: [row.cells[1].textContent, row.cells[2].textContent]}];
  }));
  const reference = el('reference');
  const method = el('method');
  const params = new URLSearchParams(location.search);
  for (const field of [reference, method]) {
    for (const key of methods.keys()) field.add(new Option(key, key));
    const value = params.get(field.id);
    field.value = methods.has(value) ? value : field === reference ? 'RJCA' : 'HGRJCA';
  }
  if (method.value === reference.value) method.value = reference.value === 'HGRJCA' ? 'GRJCA' : 'HGRJCA';

  function series(row, index, role) {
    const score = row.scores[index];
    const x = (Number(score) - 0.50) / 0.15 * 100;
    return '<div class="series ' + role + '"><div class="value"><b>' + row.name +
      '</b><strong>' + score + '</strong></div><div class="track" style="--x:' + x +
      '%" aria-hidden="true"><i class="symbol ' + role + '"></i></div></div>';
  }

  function draw() {
    const a = methods.get(reference.value);
    const b = methods.get(method.value);
    for (const field of [reference, method]) {
      const other = field === reference ? method : reference;
      for (const option of field.options) option.disabled = option.value === other.value;
    }
    const labels = [];
    el('charts').innerHTML = ['Valence', 'Arousal'].map((name, index) => {
      const delta = Number(b.scores[index]) - Number(a.scores[index]);
      const change = (delta > 0 ? '+' : '−') + Math.abs(delta).toFixed(3);
      labels.push(name + ' CCC ' + change);
      return '<div class="panel"><h3>' + name + ' CCC <span class="change' + (delta < 0 ? ' negative' : '') + '">' +
        change + '</span></h3>' + series(a, index, 'ref') + series(b, index, 'target') +
        '<div class="axis" aria-hidden="true"><span>0.50</span><span>0.55</span><span>0.60</span><span>0.65</span></div></div>';
    }).join('');
    el('summary').textContent = b.name + ' compared with ' + a.name + '. ' + labels.join('. ');
    el('permalink').href = '?reference=' + a.name + '&method=' + b.name + '#compare';
  }
  reference.addEventListener('change', draw);
  method.addEventListener('change', draw);
  el('swap').addEventListener('click', () => {
    [reference.value, method.value] = [method.value, reference.value];
    draw();
  });
  el('tex').addEventListener('click', () => {
    const rows = [methods.get(reference.value), methods.get(method.value)];
    const citation = 'praveen2025united';
    const slash = '\\';
    const breaks = slash.repeat(2);
    const lines = [
      '% https://doi.org/10.1109/CVPRW67362.2025.00573',
      '% https://praveena2j.github.io/grjca/Praveen-ABAW-2025.bib',
      slash + 'begin{table}[htbp]',
      slash + 'centering',
      slash + 'caption{Aff-Wild2 audio--visual test CCC from Table~2 of ' + slash + 'cite{' + citation + '}.}',
      slash + 'begin{tabular}{lrr}',
      slash + 'hline',
      'Method & Valence & Arousal ' + breaks,
      slash + 'hline',
      ...rows.map(row => [row.label, ...row.scores].join(' & ') + ' ' + breaks),
      slash + 'hline',
      slash + 'end{tabular}',
      slash + 'end{table}', ''
    ];
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([lines.join('\n')], {type: 'text/plain'}));
    link.download = 'aff-wild2-' + rows.map(row => row.name.toLowerCase()).join('-') + '.tex';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  });
  draw();
  el('compare').hidden = false;
})();
