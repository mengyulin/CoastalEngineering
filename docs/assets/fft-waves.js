(() => {
  'use strict';
  const { get, value, tau, colors, series, plot, timeTrace, stems, bars, makeSlider, setTitle,
    setupExperiment, periods, amplitudes, phases, wave, sum, meanSquare, limit } = FourierLab;

  const play = get('play');
  const rows = get('mix-inputs');
  periods.forEach((T, r) => {
    const row = document.createElement('div');
    row.className = 'wave-row';
    const toggle = document.createElement('label');
    toggle.style.color = colors[r];
    const check = document.createElement('input');
    check.id = 'use-' + r;
    check.type = 'checkbox';
    check.defaultChecked = true;
    toggle.append(check, T + ' s');
    row.append(toggle, makeSlider('amp-' + r, '振幅', 0, 4, 0.1, amplitudes[r], 'm', r + 1),
      makeSlider('phase-' + r, '相位', -180, 180, 5, phases[r], '°', r + 1));
    rows.append(row);
  });
  let start = 0;
  let playing = false;
  let frame;
  function setPlaying(on) {
    playing = on;
    play.textContent = on ? '暫停歷線' : '播放歷線';
    play.setAttribute('aria-pressed', String(on));
    cancelAnimationFrame(frame);
    if (!on) return;
    let previous = performance.now();
    function tick(now) {
      if (now - previous >= 50) {
        start = (start + Math.min(120, now - previous) / 1000) % 168;
        previous = now;
        drawMix();
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  function drawMix() {
    const amps = periods.map((_, r) => get('use-' + r).checked ? value('amp-' + r) : 0);
    const parts = amps.map((a, r) => {
      const d = value('phase-' + r);
      const part = series(801, n => wave(r, start + n / 20, a, d));
      plot('part-' + r, [0, 40], [-4, 4], [timeTrace(part, 20, colors[r])], {steps: 4});
      return part;
    });
    const values = series(801, n => sum(parts.map(p => p[n])));
    const range = Math.max(8, Math.ceil(sum(amps)));
    plot('mix-time', [0, 40], [-range, range], [timeTrace(values, 20)], {steps: 4});
    get('clock').textContent = '視窗起點 ' + start.toFixed(1) + ' s';
    get('mix-readout').textContent = '橫軸從視窗起點算起。這 40 秒的最高取樣水位為 ' +
      Math.max(...values).toFixed(2) + ' m。完整 168 秒的變異數為 ' +
      (sum(amps.map(a => a * a)) / 2).toFixed(3) + ' m²。';
  }
  setupExperiment('mix', drawMix, () => { start = 0; setPlaying(false); });
  play.addEventListener('click', () => setPlaying(!playing));
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPlaying(false); });

  setupExperiment('density-lab', () => {
    const mode = get('quantity').value;
    const index = get('track').selectedIndex;
    const df = value('bandwidth');
    const density = mode === 'psd';
    get('bandwidth').disabled = !density;
    const labels = { amp: '振幅（m）', var: '變異數（m²）', psd: '變異數譜密度（m²/Hz）' };
    setTitle('lines-freq', labels[mode]);
    const variances = amplitudes.map(a => a * a / 2);
    const values = mode === 'amp' ? amplitudes : variances.map(v => density ? v / df : v);
    const traces = periods.map((T, i) => {
      const p = [[1 / T, values[i]]];
      const color = i === index ? colors[1] : colors[0];
      return density ? bars(p, df, color) : stems(p, color);
    });
    plot('lines-freq', [0, 0.3], [0, density ? 720 : 4], traces, {steps: 6});
    const v = variances[index];
    const detail = density ? '高度 ' + values[index].toFixed(2) + ' m²/Hz × ' + df.toFixed(3) + ' Hz' :
      mode === 'amp' ? '振幅 ' + amplitudes[index].toFixed(1) + ' m，振幅平方除以 2' : '譜線貢獻';
    get('lines-readout').textContent = periods[index] + ' 秒成分（' + (1 / periods[index]).toFixed(4) +
      ' Hz）' + detail + ' = ' + v.toFixed(2) + ' m²，占總變異數的 ' +
      (100 * v / sum(variances)).toFixed(1) + '%。';
  });

  const shape = f => 6 * Math.exp(-0.5 * ((f - 0.13) / 0.024) ** 2) +
    1.3 * Math.exp(-0.5 * ((f - 0.265) / 0.048) ** 2);
  const bins = series(50, i => [(i + 1) / 100, shape((i + 1) / 100)]);
  const target = sum(bins.map(p => p[1])) / 100;
  function drawRandom(random) {
    const curves = series(3, () => {
      const phases = bins.map(() => tau * random());
      return series(1000, n => sum(bins.map(([f, s], i) =>
        Math.sqrt(2 * s * 0.01) * Math.cos(tau * f * n / 10 + phases[i]))));
    });
    const range = Math.max(2, ...curves.map(limit));
    curves.forEach((a, i) => plot('real-' + i, [0, 40], [-range, range],
      [timeTrace(a.slice(0, 401), 10, colors[i])], {steps: 4}));
    get('random-readout').textContent = '完整 100 秒的最高取樣水位依序為 ' +
      curves.map(a => Math.max(...a).toFixed(2)).join('、') + ' m。變異數依序為 ' +
      curves.map(a => meanSquare(a).toFixed(4)).join('、') +
      ' m²。離散譜面積為 ' + target.toFixed(4) + ' m²。';
  }
  setupExperiment('random-lab', () => {
    plot('target-freq', [0, 0.51], [0, 7],
      [bars(bins, 0.01, '#72b7b0'), {points: series(501, n => [n / 1000, shape(n / 1000)])}],
      {ticks: [0, 0.1, 0.2, 0.3, 0.4, 0.5]});
    let seed = 701;
    drawRandom(() => (seed = seed * 16807 % 2147483647) / 2147483647);
  });
  get('shuffle').addEventListener('click', () => drawRandom(Math.random));
})();
