// Real, equally spaced samples. The forward transform uses SciPy's default sign and scale.
const FourierLab = (() => {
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

  function spectrum(samples, fs, windowName = 'rect') {
    const n = samples.length;
    const weights = series(n, j => {
      if (windowName === 'hann') return 0.5 - 0.5 * Math.cos(tau * j / n);
      const edge = Math.min(j, n - j) / n;
      if (windowName === 'taper' && edge < 0.1) return 0.5 - 0.5 * Math.cos(5 * tau * edge);
      return 1;
    });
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
    const left = 45;
    const right = width - 22;
    const top = 11;
    const bottom = height - 23;
    const x = f => left + (f - xmin) * (right - left) / (xmax - xmin);
    const y = a => bottom - (a - ymin) * (bottom - top) / (ymax - ymin);
    const grid = dark ? '#385965' : '#dce6e2';
    const tickColor = dark ? '#c2deda' : '#4f676c';
    const defaultColor = dark ? '#95edd6' : colors[0];
    const format = num => String(Number(num.toPrecision(4)));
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
      if (style === 'bars') {
        for (const [f, a] of points) {
          const edge = x(f - trace.band / 2);
          const w = x(f + trace.band / 2) - edge;
          ctx.fillStyle = color;
          ctx.globalAlpha = 0.65;
          ctx.fillRect(edge, y(a), w, y(0) - y(a));
          ctx.globalAlpha = 1;
          ctx.strokeStyle = color;
          ctx.setLineDash([]);
          ctx.lineWidth = 1;
          ctx.strokeRect(edge, y(a), w, y(0) - y(a));
        }
        continue;
      }
      if (style === 'signed') {
        // Split the filled curve at zero so positive and negative areas are distinct.
        for (const sign of [1, -1]) {
          ctx.beginPath();
          ctx.moveTo(x(points[0][0]), y(0));
          for (const [t, a] of points) ctx.lineTo(x(t), y(sign * Math.max(0, sign * a)));
          ctx.lineTo(x(points.at(-1)[0]), y(0));
          ctx.fillStyle = sign === 1 ? '#72c6b6' : '#f2ae81';
          ctx.fill();
        }
      }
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
    if (config.marker) {
      const [f, a, label] = config.marker;
      const px = x(f);
      ctx.fillStyle = colors[1];
      ctx.textAlign = px > (left + right) / 2 ? 'right' : 'left';
      ctx.fillText(label, px + (ctx.textAlign === 'right' ? -7 : 7), Math.max(15, y(a) + 1));
    }
  }

  function timeTrace(values, fs, color) {
    return { points: values.map((v, i) => [i / fs, v]), color };
  }

  function stems(points, color) {
    return { points, style: 'stem', color };
  }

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

  function setTitle(id, title) {
    get(id).parentElement.querySelector('.chart-labels span').textContent = title;
    get(id).setAttribute('aria-label', title + '隨' + (id.endsWith('freq') ? '頻率' : '時間') + '的變化');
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
      for (const box of panel.querySelectorAll('input[type=checkbox]')) box.checked = box.defaultChecked;
      if (initialize) initialize();
      refresh();
    }

    panel.addEventListener('input', event => {
      if (event.target.hasAttribute('data-rebuild')) initialize();
      refresh();
    });
    panel.querySelector('[data-reset]').addEventListener('click', reset);
    reset();
  }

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

  // Make wide equations and tables keyboard-scrollable only when they overflow.
  const scrollBoxes = new ResizeObserver(entries => {
    for (const {target} of entries) {
      if (target.scrollWidth > target.clientWidth + 1) target.setAttribute('tabindex', '0');
      else target.removeAttribute('tabindex');
    }
  });
  for (const box of document.querySelectorAll('.equation, .table-box')) scrollBoxes.observe(box);

  const jump = get('jump');
  const links = [...document.querySelectorAll('.contents nav a')];
  const sections = links.map(link => get(link.hash.slice(1)));
  let active = -1;
  function updateContents() {
    const last = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    let found = sections.length - 1;
    while (found > 0 && sections[found].getBoundingClientRect().top > 110) found--;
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

  function revealAnchor() {
    const target = get(location.hash.slice(1));
    if (!target) return;
    const closed = target.closest('details:not([open])');
    if (closed || target.tagName === 'DETAILS') {
      for (let el = target; el; el = el.parentElement) {
        if (el.tagName === 'DETAILS') el.open = true;
      }
      requestAnimationFrame(() => target.scrollIntoView());
    }
  }
  window.addEventListener('hashchange', revealAnchor);
  revealAnchor();

  // The four periods, amplitudes and example phases are common to all lessons.
  const periods = [14, 8, 6, 4];
  const amplitudes = [1.8, 2.6, 2.2, 1.2];
  const phases = [30, -60, 180, -90];
  const wave = (r, t, c = amplitudes[r], degrees = phases[r]) =>
    c * Math.cos(tau * t / periods[r] + degrees * tau / 360);
  const sum = a => a.reduce((s, x) => s + x, 0);
  const signal = t => sum(periods.map((_, i) => wave(i, t)));
  const meanSquare = a => sum(a.map(v => v * v)) / a.length;
  const limit = a => Math.max(1, Math.ceil(Math.max(...a.map(Math.abs)) * 2) / 2);
  const bars = (points, band, color) => ({ points, band, color, style: 'bars' });
  return { get, value, tau, colors, series, fft, spectrum, twoSided, plot, timeTrace, stems,
    makeSlider, setTitle, setupExperiment, periods, amplitudes, phases, wave, sum, signal,
    meanSquare, limit, bars };
})();
