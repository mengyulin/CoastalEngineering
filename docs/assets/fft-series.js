(() => {
  'use strict';
  const { get, value, tau, colors, series, plot, timeTrace, setupExperiment, periods,
    signal, sum, meanSquare } = FourierLab;

  setupExperiment('harmonics', () => {
    const square = get('shape').value === 'square';
    const count = value('terms');
    const target = square ? [[0, 1], [0.5, 1], [0.5, -1], [1, -1]] :
      [[0, 0], [0.25, 1], [0.75, -1], [1, 0]];
    const approx = series(1001, i => sum(series(count, r => {
      const j = 2 * r + 1;
      const amplitude = square ? 4 / (Math.PI * j) : 8 * (-1) ** r / (Math.PI * j) ** 2;
      return amplitude * Math.sin(tau * j * i / 1000);
    })));
    plot('partial', [0, 1], [-1.5, 1.5], [
      timeTrace(approx, 1000), {points: target, color: colors[1], dashed: true}
    ], {steps: 4});
    get('partial-readout').textContent = '最高次數為第 ' + (2 * count - 1) + ' 次諧波。' +
      (square ? '注意半週期處的跳躍，附近的部分和最高達 ' + Math.max(...approx).toFixed(3) + '。' :
        '比較四分之一週期處的高度，部分和為 ' + approx[250].toFixed(3) + '，目標為 1。');
  });

  setupExperiment('projection', () => {
    const f = value('probe-f');
    const sine = get('probe-kind').value === 'sin';
    const fn = sine ? Math.sin : Math.cos;
    const fs = 1024;
    const input = series(fs + 1, i => Math.sin(tau * 4 * i / fs) + 0.5 * Math.cos(tau * 7 * i / fs));
    const basis = series(fs + 1, i => fn(tau * f * i / fs));
    const product = input.map((v, i) => v * basis[i]);
    const area = [0];
    for (let i = 1; i <= fs; i++) area.push(area[i - 1] + (product[i] + product[i - 1]) / (2 * fs));
    const integral = Number(area.at(-1).toFixed(8));
    plot('probe-signal', [0, 1], [-1.5, 1.5], [timeTrace(input, fs)], {steps: 4});
    plot('probe-basis', [0, 1], [-1, 1], [timeTrace(basis, fs, colors[1])], {steps: 4});
    plot('probe-product', [0, 1], [-1.5, 1.5], [{ ...timeTrace(product, fs), style: 'signed' }], {steps: 4});
    plot('probe-sum', [0, 1], [-0.3, 0.6], [timeTrace(area, fs, colors[2])], {steps: 4});
    get('probe-readout').textContent = '整段積分為 ' + integral + '。乘以 2 並除以 1 秒，' +
      f + ' Hz 的' + (sine ? '正弦' : '餘弦') + '係數為 ' + 2 * integral +
      (integral ? '。比較另一種測試波的結果。' : '。正負面積抵消。');
  });

  // Direct discrete projection, independent of the FFT used in the next lesson.
  const fs = 10;
  const eta = series(168 * fs, n => signal(n / fs));
  const variance = meanSquare(eta);
  const coeffs = periods.map((T, r) => {
    const theta = n => tau * n / (T * fs);
    const project = fn => 2 * sum(eta.map((v, n) => v * fn(theta(n)))) / eta.length;
    const a = project(Math.cos);
    const b = project(Math.sin);
    const c = Math.hypot(a, b);
    const phase = Math.round(Math.atan2(-b, a) * 360 / tau);
    const row = get('coeffs').insertRow();
    const label = document.createElement('label');
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.defaultChecked = r === 1;
    label.append(check, T + ' s');
    row.insertCell().append(label);
    for (const item of [168 / T, ...[a, b, c].map(v => (Math.abs(v) < 1e-8 ? 0 : v).toFixed(3)),
      (phase === -180 ? 180 : phase) + '°']) row.insertCell().textContent = item;
    return { check, values: eta.map((_, n) => a * Math.cos(theta(n)) + b * Math.sin(theta(n))) };
  });
  setupExperiment('reconstruction', () => {
    const included = coeffs.filter(part => part.check.checked);
    const rebuilt = eta.map((_, n) => sum(included.map(part => part.values[n])));
    const residual = eta.map((v, n) => v - rebuilt[n]);
    const draw = (a, color) => timeTrace(a.slice(0, 421), fs, color);
    plot('rebuild-time', [0, 42], [-8, 8], [draw(rebuilt),
      {...draw(eta, colors[1]), dashed: true}], {steps: 6});
    plot('residual', [0, 42], [-8, 8], [draw(residual, colors[2])], {steps: 6});
    get('rebuild-readout').textContent = '保留 ' + included.length + ' 列波，變異數 ' +
      meanSquare(rebuilt).toFixed(2) + ' m²，占 ' + (100 * meanSquare(rebuilt) / variance).toFixed(1) +
      '%。重建的均方根誤差為 ' + Math.sqrt(meanSquare(residual)).toFixed(3) + ' m。';
  });
})();
