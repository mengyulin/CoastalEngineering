(() => {
  'use strict';
  const { get, value, tau, colors, series, fft, spectrum, twoSided, plot, timeTrace, stems,
    makeSlider, setTitle, setupExperiment, periods, signal, sum, meanSquare, limit } = FourierLab;

  function waveInputs(prefix) {
    const ocean = get('five-scale').value === 'ocean';
    const spacing = ocean ? 0.025 : 5;
    const frequencies = ocean ? [0.1, 0.15, 0.2, 0.25, 0.4] : [10, 30, 50, 70, 90];
    const amplitudes = [0.5, 0.4, 0.3, 0.2, 0.1];
    const parent = get(prefix + '-inputs');
    parent.replaceChildren();
    for (let j = 0; j < 5; j++) {
      const row = document.createElement('div');
      row.className = 'wave-row';
      const badge = document.createElement('b');
      badge.textContent = j + 1;
      badge.style.background = colors[j];
      const id = prefix + '-' + j;
      const freq = makeSlider(id + '-f', '頻率', spacing, spacing * 20, spacing, frequencies[j], 'Hz', j + 1);
      const amp = makeSlider(id + '-a', '振幅', 0, 1, 0.05, amplitudes[j], ocean ? 'm' : '', j + 1);
      row.append(badge, freq, amp);
      parent.append(row);
    }
  }

  function drawWaves(prefix) {
    const ocean = get('five-scale').value === 'ocean';
    const n = 4096;
    const duration = ocean ? 40 : 0.2;
    const fs = n / duration;
    const inputs = get(prefix + '-inputs').children;
    const groups = new Map();
    const parts = [];
    for (let j = 0; j < inputs.length; j++) {
      const id = prefix + '-' + j;
      const a = value(id + '-a');
      const f = value(id + '-f');
      const phase = -Math.PI / 2;
      parts.push(series(n, i => a * Math.cos(tau * f * i / fs + phase)));
      const k = Math.round(f * duration);
      groups.set(k, (groups.get(k) || 0) + a);
    }
    const signal = series(n, i => sum(parts.map(part => part[i])));
    const amps = spectrum(signal, fs);
    const limit = ocean ? 0.6 : 120;
    const extreme = Math.max(...signal.map(Math.abs));
    const height = Math.max(1, Math.ceil(extreme * 2) / 2);
    const highest = Math.max(...amps.map(point => point[1]));
    const partsId = prefix + '-parts';
    const units = ocean ? '（m）' : '';
    setTitle(partsId, '五個成分' + units);
    setTitle('five-time', '合成訊號' + units);
    setTitle('five-freq', '單邊振幅' + units);
    plot(partsId, [0, duration], [-1, 1], parts.map((part, i) => timeTrace(part, fs, colors[i])), { steps: 4 });
    plot(prefix + '-time', [0, duration], [-height, height], [timeTrace(signal, fs)], { steps: 4 });
    plot(prefix + '-freq', [0, limit], [0, Math.max(1, Math.ceil(highest - 1e-9))],
      [stems(amps.filter(([f]) => f <= limit), colors[1])], { steps: 6 });
    const table = get('five-results');
    table.replaceChildren();
    for (const [k, a] of [...groups].sort(([i], [j]) => i - j)) {
      const row = table.insertRow();
      const frequency = Number(amps[k][0].toFixed(3));
      for (const cell of [frequency, k, a.toFixed(3), amps[k][1].toFixed(3)]) {
        row.insertCell().textContent = cell;
      }
    }
    get('five-readout').textContent = '分析長度 ' + duration + ' s，頻率間距 ' + (1 / duration) +
      ' Hz。' + (ocean ? '振幅單位為 m。' : '本例為無因次振幅。') +
      (groups.size < 5 ? '相同頻率的正弦波同相，輸入振幅已合併。' : '');
  }

  function drawSampling() {
    const fs = value('sample-rate');
    const alias = Math.abs(3 - fs * Math.round(3 / fs));
    const wave = (f, t) => Math.cos(tau * f * t);
    const traces = [timeTrace(series(601, j => wave(3, j / 300)), 300)];
    if (alias < 3) {
      traces.push({ ...timeTrace(series(601, j => wave(alias, j / 300)), 300, colors[1]), dashed: true });
    }
    traces.push({ ...timeTrace(series(2 * fs + 1, j => wave(3, j / fs)), fs, '#102f3b'), style: 'dots' });
    plot('sample-plot', [0, 2], [-1.2, 1.2], traces, { steps: 4 });
    let response = '3 Hz 低於此上限，取樣足以辨認這個頻率。';
    if (fs === 6) response = '正好每週期取兩點。此時取樣結果對初始相位特別敏感。';
    if (fs < 6) response = '發生混疊，量測點也吻合 ' + alias + ' Hz 的' + (alias ? '餘弦波。' : '常數訊號。');
    get('sample-readout').textContent = 'Nyquist 頻率為 ' + fs / 2 + ' Hz。' + response;
  }

  function drawLeakage() {
    const fs = 500;
    const f = value('leak-f');
    const duration = value('duration');
    const windowName = get('window').value;
    const db = get('leak-scale').value === 'db';
    const wave = t => Math.sin(tau * f * t);
    const signal = series(fs * duration, j => wave(j / fs));
    const amplitudes = spectrum(signal, fs, windowName);
    const peak = amplitudes.reduce((best, p) => p[1] > best[1] ? p : best);
    const displayed = amplitudes.filter(([freq]) => freq >= 16 && freq <= 32)
      .map(([freq, a]) => [freq, db ? Math.max(-80, 20 * Math.log10(a)) : a]);
    const seam = series(401, j => (j - 200) / 2000);
    plot('leak-seam', [-0.1, 0.1], [-1, 1], [
      { points: seam.map(t => [t, wave(duration + t)]) },
      { points: seam.map(t => [t, wave(t < 0 ? duration + t : t)]), color: colors[1], dashed: true }
    ], { steps: 4 });
    setTitle('leak-freq', db ? '相對振幅（dB）' : '窗修正後的單邊振幅');
    plot('leak-freq', [16, 32], db ? [-80, 0] : [0, 1.2], [stems(displayed)], { steps: 4 });
    get('leak-readout').textContent = '共 ' + (f * duration) + ' 個週期，頻率間距 ' +
      (1 / duration) + ' Hz。最高譜線在 ' + peak[0] + ' Hz，線性振幅為 ' +
      peak[1].toFixed(3) + '。' + (Number.isInteger(f * duration)
        ? '訊號恰好落在格點上，接縫兩側相連。' : '訊號落在格點之間，週期延拓與原波在接縫後分開。');
  }

  function drawExamples() {
    const single = series(200, j => Math.sin(tau * 10 * j / 100));
    plot('single-time', [0, 2], [-1, 1], [timeTrace(single, 100)], { steps: 4 });
    plot('single-raw', [-50, 50], [0, 100], [stems(twoSided(single, 100))],
      { ticks: [-50, -30, -10, 0, 10, 30, 50] });
    plot('single-amp', [0, 50], [0, 1], [stems(spectrum(single, 100), colors[1])], { steps: 5 });

    const pulse = series(500, i => Number(i >= 100 && i < 150));
    plot('pulse-time', [0, 1], [-0.1, 1.1], [timeTrace(pulse, 500)], { steps: 5 });
    const pulseSpectrum = twoSided(pulse, 500).filter(([f]) => Math.abs(f) <= 60);
    plot('pulse-freq', [-60, 60], [0, 50], [stems(pulseSpectrum)], { steps: 6 });
  }

  setupExperiment('sampling-lab', drawSampling);
  setupExperiment('five-lab', () => drawWaves('five'), () => waveInputs('five'));
  setupExperiment('window-lab', drawLeakage);
  drawExamples();

  // A rectangular-window one-sided periodogram. Use the same DFT for both axes.
  function analyse(data, fs) {
    const n = data.length;
    const mean = sum(data) / n;
    const centered = data.map(x => x - mean);
    const {real, imag} = fft(centered);
    const df = fs / n;
    const f = series(Math.floor(n / 2) + 1, j => j * df);
    const pair = j => j === 0 || j * 2 === n ? 1 : 2;
    const amp = f.map((_, j) => pair(j) * Math.hypot(real[j], imag[j]) / n);
    const psd = f.map((_, j) => pair(j) * (real[j] ** 2 + imag[j] ** 2) / (n * fs));
    const moments = series(3, r => df * sum(psd.map((s, j) => f[j] ** r * s)));
    const peak = psd.indexOf(Math.max(...psd.slice(1)));
    return {data, fs, df, f, amp, real, imag, psd, moments, peak, variance: meanSquare(centered)};
  }

  const recordRate = 10;
  const recordData = series(168 * recordRate, n => signal(n / recordRate));
  setupExperiment('record-lab', () => {
    const seconds = value('record-length');
    const data = recordData.slice(0, seconds * recordRate);
    const {f, amp, real, imag, variance, df, moments} = analyse(data, recordRate);
    const displayCount = 24 * recordRate + 1;
    get('record-setting').textContent = '每秒 10 筆，共 ' + data.length + ' 筆。圖 ①、③ 放大前 24 秒，圖 ② 用完整 ' +
      seconds + ' 秒計算，頻率間距為 ' + Number(df.toFixed(6)) + ' Hz。';
    plot('record-time', [0, 24], [-8, 8], [timeTrace(data.slice(0, displayCount), recordRate)], {steps: 3});

    // Identify the lines from the spectrum alone, ignoring floating-point noise.
    const bins = [];
    amp.forEach((a, k) => { if (a > 1e-9) bins.push(k); });
    const strongest = bins.reduce((best, j) => amp[j] > amp[best] ? j : best, 0);
    const info = seconds === 168
      ? '扣除平均水位後，只有第 ' + bins.join('、') + ' 格有明顯振幅。最高的是第 ' + strongest +
        ' 格，頻率 ' + f[strongest].toFixed(3) + ' Hz，振幅 ' + amp[strongest].toFixed(2) + ' m。'
      : '許多相鄰格點都有振幅。現在最高的是第 ' + strongest + ' 格（' + f[strongest].toFixed(2) +
        ' Hz），原本振幅最大的 8 秒波卻分散到多格。只看最高的譜線會誤判。';
    get('record-peaks').textContent = info;
    get('record-freq').setAttribute('aria-label', '單邊振幅譜，顯示 0 至 0.30 Hz。' + info);

    // The known periods are used only to check bins after the transform.
    const T = value('record-wave');
    const selected = periods.indexOf(T);
    const j = Math.round(seconds / T);
    get('record-bin').textContent = '第 ' + j + ' 格 ' + f[j].toFixed(4) + ' Hz';
    get('record-target').textContent = '原波 ' + (1 / T).toFixed(4) + ' Hz';
    const others = bins.filter(k => k !== j && f[k] <= 0.30).map(k => [f[k], amp[k]]);
    plot('record-freq', [0, 0.30], [0, 3], [
      {points: [[1 / T, 0], [1 / T, 3]], color: colors[1], dashed: true},
      stems(others), {...stems([[f[j], amp[j]]], colors[2]), width: 3}
    ], {steps: 3});

    // Keep the phase from X_j. The one-sided amplitude already includes its conjugate.
    const phase = Math.atan2(imag[j], real[j]);
    const recovered = series(displayCount, n => amp[j] * Math.cos(tau * f[j] * n / recordRate + phase));
    const original = series(displayCount, n => FourierLab.wave(selected, n / recordRate));
    plot('record-component', [0, 24], [-3, 3], [
      {...timeTrace(recovered, recordRate, colors[2]), width: 3},
      {...timeTrace(original, recordRate, colors[1]), dashed: true, width: 2}
    ], {steps: 3});

    const cycles = seconds / T;
    const periodFromBin = (1 / f[j]).toFixed(2);
    const phaseDegrees = Math.round(phase * 360 / tau);
    const reading = T + ' 秒波在 ' + seconds + ' 秒內完成 ' + Number(cycles.toFixed(3)) +
      ' 個週期。' + (cycles % 1 === 0.5 ? '兩格等距，取較高頻的一格。' : '') +
      '由第 ' + j + ' 格重建的波，週期 ' + periodFromBin + ' 秒、振幅 ' + amp[j].toFixed(3) +
      ' m、初相位 ' + (phaseDegrees === -180 ? 180 : phaseDegrees) + '°。';
    const result = seconds === 168
      ? '兩條線重合，前 24 秒' + (24 % T ? '約有 ' : '剛好有 ') + Number((24 / T).toFixed(2)) + ' 個週期。'
      : Number.isInteger(cycles)
        ? '週期吻合，其他成分的洩漏讓振幅與相位略有偏差。'
        : '格點頻率與原波頻率不同，兩條線的波峰出現在不同時刻。';
    get('record-match').textContent = reading + result;
    const table = get('record-results');
    table.replaceChildren();
    periods.forEach((period, i) => {
      const k = Math.round(seconds / period);
      const row = table.insertRow();
      if (i === selected) row.setAttribute('aria-current', 'true');
      for (const cell of [period, FourierLab.amplitudes[i].toFixed(3), k, f[k].toFixed(4),
        (1 / f[k]).toFixed(2), amp[k].toFixed(3)]) {
        row.insertCell().textContent = cell;
      }
    });
    get('record-readout').textContent = (seconds === 168
      ? '四列波的週期與振幅都吻合。以 8 秒波為例，振幅 2.60 m 對應的變異數為 3.38 m²。'
      : '每列只取最近一格，會漏掉分布在其他格點的貢獻。') +
      '從整段水位算得的總變異數為 ' + variance.toFixed(4) + ' m²，將全部頻率格的變異數相加也得到 ' +
      moments[0].toFixed(4) + ' m²。第 12 節會說明這個加總方法。';
  });

  // Embed the course samples so that opening the lecture via file:// does not require fetch.
  const dataSets = {
    height: analyse(JSON.parse(get('height-samples').textContent), 10),
    noise: analyse(JSON.parse(get('wave-samples').textContent), 2)
  };
  const lab = get('data-lab');
  const current = () => dataSets[get('dataset').value];
  function setBand(full) {
    const nyquist = current().fs / 2;
    for (const id of ['low', 'high']) get(id).max = nyquist;
    get('low').value = full ? 0 : 0.15;
    get('high').value = full ? nyquist : 0.30;
    if (full) get('zoom').value = 'all';
    else get('zoom').value = 'near';
  }
  for (const id of ['full-band', 'main-band']) {
    get(id).addEventListener('click', () => {
      setBand(id === 'full-band');
      lab.dispatchEvent(new Event('input'));
    });
  }
  lab.addEventListener('input', event => {
    if (event.target.id === 'dataset') setBand(false);
    if (value('high') < value('low')) {
      if (event.target.id === 'low') get('high').value = value('low');
      else get('low').value = value('high');
    }
  });
  setupExperiment('data-lab', () => {
    const {data, fs, df, f, amp, psd, moments: [m0, m1, m2], peak, variance} = current();
    const low = value('low'), high = value('high');
    const density = get('data-type').value === 'psd';
    const xMax = get('zoom').value === 'all' ? fs / 2 : 0.6;
    const y = density ? psd : amp;
    const max = Math.max(...y);
    const yMax = Math.ceil(1.16 * max * 10) / 10;
    const group = [[], []];
    let count = 0, area = 0;
    f.forEach((freq, j) => {
      const selected = freq >= low && freq <= high;
      if (selected) {
        area += psd[j] * df;
        count++;
      }
      if (freq <= xMax) group[Number(selected)].push([freq, y[j]]);
    });
    const span = 40;
    const height = limit(data);
    plot('data-time', [0, span], [-height, height], [timeTrace(data.slice(0, span * fs + 1), fs)], {steps: 4});
    setTitle('data-freq', density ? '變異數譜密度（m²/Hz）' : '單邊振幅（m）');
    plot('data-freq', [0, xMax], [0, yMax], group.map((points, i) => ({...stems(points, colors[i]), width: 1.6})),
      {steps: xMax === 0.6 ? 6 : 5, marker: [f[peak], y[peak], 'fp = ' + f[peak].toFixed(4) + ' Hz']});
    get('data-band').textContent = low.toFixed(3) + ' 至 ' + high.toFixed(3) + ' Hz 共 ' + count +
      ' 格，面積 ' + area.toFixed(6) + ' m²，占全譜 ' + (100 * area / m0).toFixed(2) + '%。' +
      (high > xMax ? '部分選取範圍在圖外，可切換至全部頻率。' : '');
    const metrics = get('data-results');
    metrics.replaceChildren();
    for (const [name, result] of [
      ['時域變異數', variance.toFixed(6) + ' m²'], ['全譜面積', m0.toFixed(6) + ' m²'],
      ['示性波高 Hₘ₀', (4 * Math.sqrt(m0)).toFixed(3) + ' m'],
      ['尖峰週期 Tₚ', (1 / f[peak]).toFixed(3) + ' s'], ['平均週期 Tₘ₀₁', (m0 / m1).toFixed(3) + ' s'],
      ['過零週期 Tₘ₀₂', Math.sqrt(m0 / m2).toFixed(3) + ' s']
    ]) {
      const pair = document.createElement('div');
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = name;
      dd.textContent = result;
      pair.append(dt, dd);
      metrics.append(pair);
    }
    get('data-readout').textContent = '上圖顯示前 40 秒。下圖及六項統計量使用完整 512 秒紀錄，取樣頻率 ' +
      fs + ' Hz，頻率間距 ' + df.toFixed(6) + ' Hz。時域與頻域差值為 ' +
      Math.abs(variance - m0).toExponential(1) + ' m²。';
  }, () => setBand(false));
})();
