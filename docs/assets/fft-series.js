(() => {
  'use strict';
  const { get, value, tau, colors, series, plot, timeTrace, setupExperiment, periods, fft, bars,
    signal, sum, meanSquare } = FourierLab;

  // Figures 5–6: take one sample per second. Both spectra use the same record.
  const sampleRate = 1;
  const count = 168 * sampleRate;
  const df = sampleRate / count;
  const samples = series(count, n => signal(n / sampleRate));
  const mean = sum(samples) / count;
  const { real, imag } = fft(samples.map(y => y - mean));
  const density = samples.map((_, i) => (real[i] ** 2 + imag[i] ** 2) / (count * sampleRate));
  const folded = series(count / 2 + 1, i =>
    i === 0 || i === count / 2 ? density[i] : density[i] + density[count - i]);

  const recordTrace = timeTrace(series(481, n => signal(n / 20)), 20);
  const sampleDots = { ...timeTrace(samples.slice(0, 25), sampleRate, '#142f37'), style: 'dots' };
  setupExperiment('sample-spectrum', () => {
    const i = value('series-bin');
    const two = get('series-side').value === 'two';
    const spectrum = two ? density : folded;
    const pair = two ? [i, count - i] : [i];
    // Recover the selected wave from the measured samples, not its input parameters.
    const a = 2 * real[i] / count;
    const b = -2 * imag[i] / count;
    const component = recordTrace.points.map(([t]) => {
      const angle = tau * i * df * t;
      return [t, a * Math.cos(angle) + b * Math.sin(angle)];
    });
    plot('series-samples', [0, 24], [-8, 8], [
      recordTrace, sampleDots, { points: component, color: colors[1], dashed: true, width: 2 }
    ], {steps: 4});
    // Horizontal units are DFT indices. A bar one index wide spans df Hz.
    const other = spectrum.map((s, j) => [j, s]).filter(([j, s]) => !pair.includes(j) && s > 1e-12);
    plot('series-density', [0, spectrum.length - 1], [0, 600], [
      bars(other, 1, colors[0]),
      bars(pair.map(j => [j, spectrum[j]]), 1, colors[1])
    ], {ticks: two ? [0, i, count / 2, count - i] : [0, i, count / 2]});
    const amplitude = Math.hypot(a, b);
    const contribution = sum(pair.map(j => spectrum[j])) * df;
    const description = two
      ? '第 ' + i + ' 格和第 ' + (count - i) + ' 格各高 ' + density[i].toFixed(2) + ' m²/Hz，各占 ' +
        (density[i] * df).toFixed(2) + ' m²。'
      : '合併至第 ' + i + ' 格後，高度為 ' + folded[i].toFixed(2) + ' m²/Hz。';
    get('series-result').textContent = '頻率 ' + (i * df).toFixed(4) + ' Hz，振幅 ' +
      amplitude.toFixed(2) + ' m。' + description + '橘色面積 ' + contribution.toFixed(2) +
      ' m²，全譜面積 ' + (sum(spectrum) * df).toFixed(2) + ' m²。';
  });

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
