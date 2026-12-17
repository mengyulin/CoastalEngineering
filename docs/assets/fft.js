// Real, equally spaced samples. The forward transform uses SciPy's default sign and scale.
(() => {
  'use strict';

  const get = id => document.getElementById(id);
  const value = id => Number(get(id).value);
  const tau = 2 * Math.PI;
  const colors = ['#08776f', '#b64e20', '#365ec1', '#8c458a', '#78631c'];
  const series = (count, fn) => Array.from({ length: count }, (_, index) => fn(index));

  // Split the even and odd samples recursively. The 200- and 500-point
  // examples end in short odd-length transforms, evaluated by direct summation.
  function fft(samples) {
    const n = samples.length;
    const real = new Float64Array(n);
    const imag = new Float64Array(n);
    if (n % 2) {
      for (let k = 0; k < n; k++) {
        for (let j = 0; j < n; j++) {
          const angle = tau * k * j / n;
          real[k] += samples[j] * Math.cos(angle);
          imag[k] -= samples[j] * Math.sin(angle);
        }
      }
      return { real, imag };
    }
    const half = n / 2;
    const even = fft(series(half, j => samples[2 * j]));
    const odd = fft(series(half, j => samples[2 * j + 1]));
    for (let k = 0; k < half; k++) {
      const c = Math.cos(tau * k / n);
      const s = Math.sin(tau * k / n);
      const re = c * odd.real[k] + s * odd.imag[k];
      const im = c * odd.imag[k] - s * odd.real[k];
      real[k] = even.real[k] + re;
      imag[k] = even.imag[k] + im;
      real[k + half] = even.real[k] - re;
      imag[k + half] = even.imag[k] - im;
    }
    return { real, imag };
  }

  function spectrum(samples, fs, hann = false) {
    const n = samples.length;
    const weights = series(n, j => hann ? 0.5 - 0.5 * Math.cos(tau * j / n) : 1);
    const gain = weights.reduce((sum, w) => sum + w, 0);
    const { real, imag } = fft(samples.map((x, j) => x * weights[j]));
    return series(Math.floor(n / 2) + 1, k => {
      const factor = k === 0 || 2 * k === n ? 1 : 2;
      const amplitude = factor * Math.hypot(real[k], imag[k]) / gain;
      return [k * fs / n, amplitude];
    });
  }

  function twoSided(samples, fs) {
    const n = samples.length;
    const { real, imag } = fft(samples);
    return series(n, j => {
      const k = j - Math.floor(n / 2);
      const index = (k + n) % n;
      return [k * fs / n, Math.hypot(real[index], imag[index])];
    });
  }

  // Axis labels and samples share the same transform in CSS pixels.
  const charts = new Map();
  const resizeObserver = new ResizeObserver(entries => {
    for (const entry of entries) paint(entry.target, charts.get(entry.target));
  });

  function plot(id, xRange, yRange, traces, options = {}) {
    const canvas = get(id);
    const config = { xRange, yRange, traces, ...options };
    if (!charts.has(canvas)) resizeObserver.observe(canvas);
    charts.set(canvas, config);
    paint(canvas, config);
  }

  function paint(canvas, config) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const scale = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    const { xRange: [xmin, xmax], yRange: [ymin, ymax], traces, dark } = config;
    const left = 40;
    const right = width - 16;
    const top = 11;
    const bottom = height - 23;
    const x = f => left + (f - xmin) * (right - left) / (xmax - xmin);
    const y = a => bottom - (a - ymin) * (bottom - top) / (ymax - ymin);
    const grid = dark ? '#385965' : '#dce6e2';
    const tickColor = dark ? '#c2deda' : '#4f676c';
    const defaultColor = dark ? '#95edd6' : colors[0];
    const format = num => String(Number(num.toFixed(3)));
    const xSteps = config.steps || (width < 380 ? 4 : 5);
    const ticks = config.ticks || series(xSteps + 1, j => xmin + j * (xmax - xmin) / xSteps);
    ctx.font = '12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = tickColor;
    ctx.lineWidth = 1;
    ctx.strokeStyle = grid;
    ctx.beginPath();
    for (const tick of ticks) {
      ctx.moveTo(x(tick), top);
      ctx.lineTo(x(tick), bottom);
      ctx.fillText(format(tick), x(tick), bottom + 16);
    }
    ctx.textAlign = 'right';
    for (const tick of [ymin, (ymin + ymax) / 2, ymax]) {
      ctx.moveTo(left, y(tick));
      ctx.lineTo(right, y(tick));
      ctx.fillText(format(tick), left - 6, y(tick) + 4);
    }
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.rect(left - 1, top - 4, right - left + 2, bottom - top + 5);
    ctx.clip();
    for (const trace of traces) {
      const { points, style, color = defaultColor } = trace;
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.setLineDash(trace.dashed ? [6, 4] : []);
      const dense = points.length > (right - left) / 7;
      ctx.lineWidth = trace.width || (style === 'stem' && !dense ? 2.3 : 1.6);
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (const [time, amplitude] of points) {
        if (style === 'dots') {
          ctx.moveTo(x(time) + 3.5, y(amplitude));
          ctx.arc(x(time), y(amplitude), 3.5, 0, tau);
        } else if (style === 'stem') {
          if (amplitude - ymin < 1e-9) continue;
          ctx.moveTo(x(time), bottom);
          ctx.lineTo(x(time), y(amplitude));
        } else {
          ctx.lineTo(x(time), y(amplitude));
        }
      }
      if (style === 'dots') ctx.fill();
      else ctx.stroke();
      if (style === 'stem' && !dense) {
        for (const [f, a] of points) {
          if (a - ymin < (ymax - ymin) * 0.01) continue;
          ctx.beginPath();
          ctx.arc(x(f), y(a), 3, 0, tau);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function timeTrace(values, fs, color) {
    return { points: values.map((v, i) => [i / fs, v]), color };
  }

  function stems(points, color) {
    return { points, style: 'stem', color };
  }

  function sumWaves(waves) {
    return waves.reduce((total, part) => total.map((v, j) => v + part[j]));
  }

  function showIntro(choice) {
    const fs = 12.8;
    const parts = [[0.2, 0.8, 0], [0.5, 0.4, 0.7], [0.8, 0.2, -0.6]];
    const waves = parts.map(([f, a, phase]) =>
      series(256, j => a * Math.cos(tau * f * j / fs + phase)));
    const values = choice === 'all' ? sumWaves(waves) : waves[Number(choice)];
    plot('intro-time', [0, 20], [-1.5, 1.5], [timeTrace(values, fs)], { dark: true, steps: 4 });
    plot('intro-freq', [0, 1], [0, 1], [stems(spectrum(values, fs), '#f4bc7e')], { dark: true, steps: 5 });
    const descriptions = [
      '每 5 秒一次，20 秒內有 4 個週期。譜峰在 0.2 Hz，振幅 0.8 m。',
      '每 2 秒一次，20 秒內有 10 個週期。譜峰在 0.5 Hz，振幅 0.4 m。',
      '每 1.25 秒一次，20 秒內有 16 個週期。譜峰在 0.8 Hz，振幅 0.2 m。'
    ];
    get('intro-readout').textContent = choice === 'all'
      ? '試著選一個週期，看看它對應下圖的哪一個峰。'
      : descriptions[Number(choice)];
  }

  const waveButtons = document.querySelectorAll('[data-wave]');
  for (const button of waveButtons) {
    button.addEventListener('click', () => {
      for (const item of waveButtons) item.setAttribute('aria-pressed', item === button);
      showIntro(button.dataset.wave);
    });
  }
  showIntro('all');

  // Keep the adjustable components on DFT frequencies. The leakage lab
  // deliberately removes that restriction.
  function makeSlider(id, label, min, max, step, initial, unit, row) {
    const field = document.createElement('label');
    field.className = 'slider';
    const caption = document.createElement('span');
    const output = document.createElement('span');
    output.className = 'amount';
    output.setAttribute('aria-hidden', 'true');
    caption.append(label, output);
    const input = document.createElement('input');
    input.type = 'range';
    input.id = id;
    input.min = min;
    input.max = max;
    input.step = step;
    input.defaultValue = initial;
    input.value = initial;
    input.dataset.unit = unit;
    input.setAttribute('aria-label', '成分波 ' + row + ' 的' + label);
    field.append(caption, input);
    return field;
  }

  function waveInputs(prefix) {
    const mix = prefix === 'mix';
    const ocean = !mix && get('five-scale').value === 'ocean';
    const spacing = mix ? 0.05 : ocean ? 0.025 : 5;
    const frequencies = mix ? [0.2, 0.5, 0.8, 0.3, 0.65] :
      ocean ? [0.1, 0.15, 0.2, 0.25, 0.4] : [10, 30, 50, 70, 90];
    const amplitudes = mix ? [0.8, 0.4, 0.2, 0.3, 0.15] : [0.5, 0.4, 0.3, 0.2, 0.1];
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
      const amp = makeSlider(id + '-a', '振幅', 0, 1, 0.05, amplitudes[j], mix || ocean ? 'm' : '', j + 1);
      row.append(badge, freq, amp);
      if (mix) row.append(makeSlider(id + '-p', '相位', -180, 180, 15, 0, '°', j + 1));
      parent.append(row);
    }
  }

  function drawWaves(prefix) {
    const mix = prefix === 'mix';
    const ocean = !mix && get('five-scale').value === 'ocean';
    const count = mix ? value('mix-count') : 5;
    const n = mix ? 512 : 4096;
    const duration = mix ? 20 : ocean ? 40 : 0.2;
    const fs = n / duration;
    const inputs = get(prefix + '-inputs').children;
    const groups = new Map();
    const parts = [];
    for (let j = 0; j < inputs.length; j++) {
      inputs[j].hidden = j >= count;
      if (j >= count) continue;
      const id = prefix + '-' + j;
      const a = value(id + '-a');
      const f = value(id + '-f');
      const phase = mix ? value(id + '-p') * Math.PI / 180 : -Math.PI / 2;
      parts.push(series(n, i => a * Math.cos(tau * f * i / fs + phase)));
      const k = Math.round(f * duration);
      groups.set(k, (groups.get(k) || 0) + a);
    }
    const signal = sumWaves(parts);
    const amps = spectrum(signal, fs);
    const limit = mix ? 1.2 : ocean ? 0.6 : 120;
    const extreme = Math.max(...signal.map(Math.abs));
    const height = Math.max(1, Math.ceil(extreme * 2) / 2);
    const highest = Math.max(...amps.map(point => point[1]));
    const partsId = prefix + '-parts';
    if (!mix) {
      const units = ocean ? '（m）' : '';
      setTitle(partsId, '五個成分' + units);
      setTitle('five-time', '合成訊號' + units);
      setTitle('five-freq', '單邊振幅' + units);
    }
    plot(partsId, [0, duration], [-1, 1], parts.map((part, i) => timeTrace(part, fs, colors[i])), { steps: 4 });
    plot(prefix + '-time', [0, duration], [-height, height], [timeTrace(signal, fs)], { steps: 4 });
    plot(prefix + '-freq', [0, limit], [0, Math.max(1, Math.ceil(highest - 1e-9))],
      [stems(amps.filter(([f]) => f <= limit), colors[1])], { steps: 6 });
    if (mix) {
      const max = Math.max(...signal);
      const at = signal.indexOf(max) / fs;
      get('mix-readout').textContent = extreme < 1e-9 ? '各取樣點的合成位移均為零。' :
        '取樣點中的最高水位為 ' + max.toFixed(3) + ' m，出現在 ' + at.toFixed(2) +
        ' 秒。最高譜峰的振幅為 ' + highest.toFixed(3) + ' m。';
      return;
    }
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

  function drawProjection() {
    const f = value('probe-f');
    const fn = get('probe-kind').value === 'sin' ? Math.sin : Math.cos;
    const x = series(128, j => Math.sin(tau * 4 * j / 128) + 0.5 * Math.cos(tau * 7 * j / 128));
    const basis = series(128, j => fn(tau * f * j / 128));
    const product = x.map((v, i) => v * basis[i]);
    const sum = Number(product.reduce((a, b) => a + b, 0).toFixed(8));
    plot('probe-signal', [0, 1], [-1.5, 1.5], [timeTrace(x, 128)], { steps: 4 });
    plot('probe-basis', [0, 1], [-1, 1], [timeTrace(basis, 128, colors[1])], { steps: 4 });
    plot('probe-product', [0, 1], [-1.5, 1.5], [timeTrace(product, 128, colors[2])], { steps: 4 });
    get('probe-readout').textContent = '128 個乘積的總和為 ' + sum + '，乘上 2/128 後得到 ' +
      (sum / 64) + '。' + (sum ? '這就是所選測試波的係數。' : '請再試同頻率的另一種測試波。');
  }

  function setTitle(id, title) {
    get(id).parentElement.querySelector('.chart-labels span').textContent = title;
    get(id).setAttribute('aria-label', title + '隨' + (id.endsWith('freq') ? '頻率' : '時間') + '的變化');
  }

  function drawLeakage() {
    const fs = 500;
    const f = value('leak-f');
    const duration = value('duration');
    const hann = get('window').value === 'hann';
    const db = get('leak-scale').value === 'db';
    const wave = t => Math.sin(tau * f * t);
    const signal = series(fs * duration, j => wave(j / fs));
    const amplitudes = spectrum(signal, fs, hann);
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

    const data = JSON.parse(get('wave-samples').textContent);
    const mean = data.reduce((a, b) => a + b, 0) / data.length;
    const amps = spectrum(data.map(v => v - mean), 2);
    plot('data-time', [0, 30], [-2, 2], [timeTrace(data.slice(0, 61), 2)], { steps: 6 });
    plot('data-freq', [0, 1], [0, 0.8], [{ ...stems(amps, colors[1]), width: 1.4 }], { steps: 5 });
  }

  function setupExperiment(id, draw, initialize) {
    const panel = get(id);
    function refresh() {
      for (const input of panel.querySelectorAll('input[type=range]')) {
        const text = (input.value + ' ' + input.dataset.unit).trim();
        input.parentElement.querySelector('.amount').textContent = text;
        input.setAttribute('aria-valuetext', text);
      }
      draw();
    }

    function reset() {
      for (const select of panel.querySelectorAll('select')) {
        const initial = [...select.options].findIndex(option => option.defaultSelected);
        select.selectedIndex = Math.max(initial, 0);
      }
      for (const range of panel.querySelectorAll('input[type=range]')) range.value = range.defaultValue;
      if (initialize) initialize();
      refresh();
    }

    panel.addEventListener('input', event => {
      if (event.target.id === 'five-scale') initialize();
      refresh();
    });
    panel.querySelector('[data-reset]').addEventListener('click', reset);
    reset();
  }

  setupExperiment('mix', () => drawWaves('mix'), () => waveInputs('mix'));
  setupExperiment('sampling-lab', drawSampling);
  setupExperiment('projection', drawProjection);
  setupExperiment('five-lab', () => drawWaves('five'), () => waveInputs('five'));
  setupExperiment('window-lab', drawLeakage);
  drawExamples();

  const quiz = get('quiz');
  const questions = quiz.querySelectorAll('fieldset');
  quiz.addEventListener('submit', event => {
    event.preventDefault();
    let correct = 0;
    let unanswered = 0;
    for (const field of questions) {
      const selected = field.querySelector('input:checked');
      const answer = field.dataset.answer;
      const feedback = field.querySelector('p');
      const success = selected?.value === answer;
      if (success) correct++;
      if (!selected) unanswered++;
      const answerText = field.querySelectorAll('label span')[Number(answer)].textContent;
      const prefix = selected ? '再想一想。' : '尚未作答。';
      feedback.querySelector('strong').textContent = success ? '答對了。' : prefix + '正解為「' + answerText + '」。';
      feedback.classList.toggle('incorrect', !success);
      feedback.hidden = false;
    }
    get('score').textContent = '答對 ' + correct + ' / ' + questions.length + ' 題' +
      (unanswered ? '，還有 ' + unanswered + ' 題未作答。' : '。');
  });

  function clearFeedback() {
    for (const field of questions) field.querySelector('p').hidden = true;
    get('score').textContent = '';
  }
  quiz.addEventListener('reset', clearFeedback);
  quiz.addEventListener('change', clearFeedback);

  for (const button of document.querySelectorAll('.copy')) {
    const code = button.closest('.example').querySelector('code');
    let timer;
    button.addEventListener('click', async () => {
      clearTimeout(timer);
      try {
        await navigator.clipboard.writeText(code.textContent);
        button.textContent = '已複製';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(code);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        button.textContent = '已選取，請手動複製';
      }
      timer = setTimeout(() => { button.textContent = '複製程式碼'; }, 2500);
    });
  }

  const jump = get('jump');
  const links = [...document.querySelectorAll('.contents nav a')];
  const sections = links.map(link => get(link.hash.slice(1)));
  let active = -1;
  function updateContents() {
    const last = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    const found = sections.findLastIndex(section => section.getBoundingClientRect().top <= 110);
    const index = last ? sections.length - 1 : Math.max(0, found);
    if (active === index) return;
    if (active >= 0) links[active].removeAttribute('aria-current');
    links[index].setAttribute('aria-current', 'location');
    jump.selectedIndex = index;
    active = index;
  }
  jump.addEventListener('change', () => { location.hash = jump.value; });
  window.addEventListener('scroll', updateContents, { passive: true });
  window.addEventListener('resize', updateContents);
  updateContents();
})();
