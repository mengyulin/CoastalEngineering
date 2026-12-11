// Rectangular standing wave from BasinOscillation_Ani3D.ipynb.
// Coordinates u = x/Lx, v = y/Ly, phase = t/T. Elevation is divided by A.
(() => {
  const preview = document.getElementById('preview');
  const canvas = preview || document.getElementById('surface');
  const ctx = canvas.getContext('2d');
  const get = id => document.getElementById(id);
  const cols = 99;
  const rows = 49;
  const stops = [[34,69,146], [46,152,162], [185,249,204]];
  const rgbValues = Array.from({length: 257}, (_, i) => {
    const segment = i < 128 ? 0 : 1;
    const f = i / 128 - segment;
    return stops[segment].map((a, k) => Math.round(a + (stops[segment + 1][k] - a) * f));
  });
  const palette = rgbValues.map(rgb => 'rgb(' + rgb.join(',') + ')');
  let m = 2, n = 1, phase = 0, playing = false, animationId = 0;
  let w, h;
  let shapes = [];
  let planImage;
  const phaseFactor = () => Math.cos(2 * Math.PI * phase);
  const colorIndex = value => Math.max(0, Math.min(256, Math.round(128 * (1 + value))));

  function buildMode() {
    shapes = Array.from({length: rows + 1}, (_, j) =>
      Array.from({length: cols + 1}, (_, i) =>
        Math.sin(m * Math.PI * i / cols) * Math.sin(n * Math.PI * j / rows)));
    planImage = document.createElement('canvas');
    planImage.width = cols + 1;
    planImage.height = rows + 1;
  }

  function project(u, v, elevation = 0) {
    return [w * (.07 + .65 * u + .22 * v),
            h * (.59 + .18 * u - .29 * v - .23 * elevation)];
  }

  function line(a, b, color, width = 1) {
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function label(text, x, y, align = 'center') {
    ctx.fillStyle = '#d5ebe5';
    ctx.font = '12px ui-monospace, monospace';
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
  }

  function surface() {
    const time = phaseFactor();
    const points = shapes.map((row, j) => row.map((value, i) =>
      project(i / cols, j / rows, value * time)));
    // Paint from the far side toward the viewer for correct occlusion.
    for (let j = rows - 1; j >= 0; j--) {
      for (let i = 0; i < cols; i++) {
        const avg = (shapes[j][i] + shapes[j][i+1] + shapes[j+1][i+1] + shapes[j+1][i]) / 4;
        ctx.fillStyle = palette[colorIndex(avg * time)];
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = .65;
        ctx.beginPath();
        ctx.moveTo(...points[j][i]);
        ctx.lineTo(...points[j][i+1]);
        ctx.lineTo(...points[j+1][i+1]);
        ctx.lineTo(...points[j+1][i]);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (j % 3 === 0) line(points[j][i], points[j][i+1], '#103a4c80', .8);
        if (i % 3 === 0) line(points[j][i], points[j+1][i], '#103a4c80', .8);
      }
    }
    line(project(0,0), project(1,0), '#9ed5d2');
    line(project(1,0), project(1,1), '#9ed5d2');
    const xAxis = project(.5,0), yAxis = project(1,.5);
    label('x · 2 m', xAxis[0], xAxis[1] + 20);
    label('y · 1 m', yAxis[0]+5, yAxis[1]+17);
    label('0', ...project(-.025,0));
  }

  function plan() {
    const time = phaseFactor();
    const imageCtx = planImage.getContext('2d');
    const pixels = imageCtx.createImageData(cols + 1, rows + 1);
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const pos = ((rows - j) * (cols + 1) + i) * 4;
        const k = colorIndex(shapes[j][i] * time);
        pixels.data.set(rgbValues[k], pos);
        pixels.data[pos + 3] = 255;
      }
    }
    imageCtx.putImageData(pixels, 0, 0);
    const width = Math.min(w * .78, h * 1.45), height = width / 2;
    const x = (w-width)/2 + 8, y = (h-height)/2;
    ctx.drawImage(planImage, x, y, width, height);
    ctx.strokeStyle = '#d4ebe5';
    ctx.strokeRect(x, y, width, height);
    ctx.setLineDash([4,4]);
    for (let i = 1; i < m; i++) line([x+i*width/m,y], [x+i*width/m,y+height], '#e0f3eb');
    for (let j = 1; j < n; j++) line([x,y+j*height/n], [x+width,y+j*height/n], '#e0f3eb');
    ctx.setLineDash([]);
    label('x · 2 m', x+width/2, y+height+20);
    ctx.save();
    ctx.translate(x-10, y+height/2);
    ctx.rotate(-Math.PI/2);
    label('y · 1 m',0,0);
    ctx.restore();
    label('0', x-8, y+height+12);
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    if (!preview && get('view').value === 'plan') plan();
    else surface();
    if (!preview) {
      get('phase').value = phase;
      get('phase-value').value = phase.toFixed(2);
    }
  }

  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    draw();
  }

  function pause() {
    cancelAnimationFrame(animationId);
    playing = false;
    get('play').textContent = '播放動畫';
  }

  buildMode();
  new ResizeObserver(resize).observe(canvas);
  if (preview) return;

  function updateMode() {
    m = Number(get('mode-x').value);
    n = Number(get('mode-y').value);
    buildMode();
    const modeLabel = get('mode-text');
    const [modeX, modeY] = modeLabel.querySelectorAll('mn');
    modeX.textContent = m;
    modeY.textContent = n;
    modeLabel.querySelector('annotation').textContent = `(m,n)=(${m},${n})`;
    get('nodes-y').textContent = m - 1;
    get('nodes-x').textContent = n - 1;
    get('antinodes').textContent = m * n;
    draw();
  }
  get('mode-x').addEventListener('change', updateMode);
  get('mode-y').addEventListener('change', updateMode);
  get('view').addEventListener('change', () => {
    get('view-title').textContent = get('view').selectedOptions[0].text;
    draw();
  });
  get('phase').addEventListener('input', event => {
    pause();
    phase = Number(event.target.value);
    draw();
  });
  get('reset').addEventListener('click', () => {
    pause();
    phase = 0;
    draw();
  });
  get('play').addEventListener('click', () => {
    if (playing) { pause(); return; }
    playing = true;
    get('play').textContent = '暫停動畫';
    const origin = performance.now() - phase * 1000;
    let lastPaint = -Infinity;
    function tick(now) {
      if (now - lastPaint >= 1000/30 - 1) {
        phase = ((now-origin)/1000) % 1;
        draw();
        lastPaint = now;
      }
      animationId = requestAnimationFrame(tick);
    }
    animationId = requestAnimationFrame(tick);
  });
  resize();
  updateMode();
})();
