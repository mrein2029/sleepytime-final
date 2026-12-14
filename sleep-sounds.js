// Sleep sounds: calm background audio made right in the browser (no files to download).
// Three sounds: gentle rain, ocean waves and a soft lullaby. Includes volume and a
// sleep timer that slowly fades the sound out.
(function () {
  const SOUNDS = [
    { id: 'rain', label: 'Rain', icon: '🌧️' },
    { id: 'waves', label: 'Ocean waves', icon: '🌊' },
    { id: 'lullaby', label: 'Lullaby', icon: '🎵' },
  ];

  let ctx, master, current = null, stopFns = [], timerId = null, fadeId = null;
  let volume = parseFloat(localStorage.getItem('lightsout-sound-volume') || '0.6');

  // ---------- audio building blocks ----------
  function setup() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
  }

  function noiseBuffer(type) {
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let last = 0, b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        if (type === 'brown') { last = (last + 0.02 * white) / 1.02; d[i] = last * 3.5; }
        else if (type === 'pink') {
          b0 = 0.99886 * b0 + white * 0.0555179; b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520; b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522; b5 = -0.7616 * b5 - white * 0.0168980;
          d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11; b6 = white * 0.115926;
        }
        else d[i] = white * 0.5;
      }
    }
    return buf;
  }

  function loopNoise(type) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(type);
    src.loop = true;
    src.start();
    return src;
  }

  function reverb(seconds) {
    const len = ctx.sampleRate * seconds;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    const c = ctx.createConvolver();
    c.buffer = buf;
    return c;
  }

  // ---------- the three sounds ----------
  function playRain(out) {
    // cozy rain heard from inside: a soft, muffled patter on the window,
    // lots of gentle drops, and a slow drip now and then
    const patter = loopNoise('pink');
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 250;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1600; lp.Q.value = 0.4;
    const pg = ctx.createGain(); pg.gain.value = 0.5;
    patter.connect(hp).connect(lp).connect(pg).connect(out);

    // the rain swells and softens very slowly
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.04;
    const depth = ctx.createGain(); depth.gain.value = 0.12;
    lfo.connect(depth).connect(pg.gain);
    lfo.start();

    // a shared soft filter so every drop sounds muffled, like through glass
    const glass = ctx.createBiquadFilter(); glass.type = 'lowpass'; glass.frequency.value = 2600;
    glass.connect(out);

    const dropBuf = noiseBuffer('white');
    let alive = true, tids = [];

    function drop() {
      if (!alive) return;
      const t = ctx.currentTime + 0.02;
      const src = ctx.createBufferSource(); src.buffer = dropBuf;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
      bp.frequency.value = 900 + Math.random() * 1800; bp.Q.value = 3;
      const g = ctx.createGain();
      const level = 0.05 + Math.random() * 0.1;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(level, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03 + Math.random() * 0.05);
      let node = src.connect(bp).connect(g);
      if (ctx.createStereoPanner) { const pan = ctx.createStereoPanner(); pan.pan.value = Math.random() * 1.6 - 0.8; node = node.connect(pan); }
      node.connect(glass);
      src.start(t, Math.random() * 3, 0.1);
      tids[0] = setTimeout(drop, 15 + Math.random() * 70);
    }

    function drip() {
      // a slow, round drip, like water falling from the roof edge
      if (!alive) return;
      const t = ctx.currentTime + 0.02;
      const o = ctx.createOscillator(); o.type = 'sine';
      const f = 700 + Math.random() * 300;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.6, t + 0.06);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.connect(g).connect(glass);
      o.start(t); o.stop(t + 0.15);
      tids[1] = setTimeout(drip, 1500 + Math.random() * 3000);
    }

    drop();
    tids[1] = setTimeout(drip, 1200);

    return () => { alive = false; tids.forEach(clearTimeout); patter.stop(); lfo.stop(); };
  }

  function playWaves(out) {
    const src = loopNoise('brown');
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
    const g = ctx.createGain(); g.gain.value = 0.25;
    src.connect(lp).connect(g).connect(out);

    // slow swell, like waves rolling in about every 9 seconds
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.11;
    const depth = ctx.createGain(); depth.gain.value = 0.22;
    lfo.connect(depth).connect(g.gain);
    const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.11;
    const fdepth = ctx.createGain(); fdepth.gain.value = 400;
    lfo2.connect(fdepth).connect(lp.frequency);
    lfo.start(); lfo2.start();

    return () => { src.stop(); lfo.stop(); lfo2.stop(); };
  }

  function playLullaby(out) {
    // A slow music-box lullaby: an original 16-bar tune in 3/4 time,
    // with soft low notes underneath and a roomy echo.
    const verb = reverb(3.5);
    const wet = ctx.createGain(); wet.gain.value = 0.45;
    const dry = ctx.createGain(); dry.gain.value = 0.6;
    const warm = ctx.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 3200;
    warm.connect(dry); warm.connect(verb);
    verb.connect(wet).connect(out);
    dry.connect(out);

    const N = { G3: 196, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F3: 174.61, A3: 220, E3: 164.81 };
    // [note, beats]; 3 beats per bar
    const tune = [
      ['E5', 1], ['D5', 1], ['C5', 1],   ['G4', 2], ['E4', 1],
      ['F4', 1], ['A4', 1], ['C5', 1],   ['B4', 3],
      ['C5', 1], ['B4', 1], ['A4', 1],   ['G4', 2], ['E4', 1],
      ['D4', 1], ['E4', 1], ['F4', 1],   ['E4', 3],
      ['E5', 1], ['D5', 1], ['C5', 1],   ['G4', 2], ['A4', 1],
      ['F4', 1], ['A4', 1], ['D5', 1],   ['C5', 3],
      ['B4', 1], ['A4', 1], ['G4', 1],   ['F4', 2], ['D4', 1],
      ['E4', 2], ['D4', 1],              ['C4', 3],
    ];
    // one low note per bar
    const bass = ['C4', 'G3', 'F3', 'G3', 'A3', 'E3', 'F3', 'C4', 'C4', 'G3', 'F3', 'C4', 'G3', 'G3', 'C4', 'C4'];
    const beat = 60 / 62; // slow, about 62 beats per minute
    let alive = true, tid;

    function chime(freq, start, level, length) {
      // music-box tone: a pure note plus quieter overtones, quick start, long fade
      [[1, 1], [2, 0.25], [3, 0.08]].forEach(([mult, amt]) => {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq * mult;
        const e = ctx.createGain();
        e.gain.setValueAtTime(0.0001, start);
        e.gain.exponentialRampToValueAtTime(level * amt, start + 0.008);
        e.gain.exponentialRampToValueAtTime(0.0001, start + length / mult);
        o.connect(e).connect(warm);
        o.start(start); o.stop(start + length + 0.1);
      });
    }

    function phrase() {
      if (!alive) return;
      let t = ctx.currentTime + 0.1;
      const begin = t;
      tune.forEach(([n, beats]) => { chime(N[n], t, 0.11, 2.6 + beats * 0.4); t += beats * beat; });
      bass.forEach((n, i) => chime(N[n] / 2, begin + i * 3 * beat, 0.07, 3.2));
      const total = (t - begin) + 2 * beat; // short rest before it repeats
      tid = setTimeout(phrase, total * 1000);
    }
    phrase();

    return () => { alive = false; clearTimeout(tid); };
  }

  const PLAYERS = { rain: playRain, waves: playWaves, lullaby: playLullaby };

  // ---------- controls ----------
  function fadeTo(value, seconds) {
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(value, now + seconds);
  }

  function stopSounds() {
    stopFns.forEach(fn => { try { fn(); } catch (e) {} });
    stopFns = [];
  }

  function play(id) {
    setup();
    ctx.resume();
    clearTimeout(fadeId);
    if (current) {
      fadeTo(0, 0.4);
      const old = stopFns; stopFns = [];
      setTimeout(() => old.forEach(fn => { try { fn(); } catch (e) {} }), 450);
    }
    current = id;
    setTimeout(() => {
      if (current !== id) return;
      // each sound gets its own output; disconnecting it silences
      // anything that sound already scheduled (like queued lullaby notes)
      const out = ctx.createGain();
      out.connect(master);
      const stopSound = PLAYERS[id](out);
      stopFns.push(() => { stopSound(); out.disconnect(); });
      fadeTo(volume, 2);
    }, 450);
    render();
  }

  function stop(seconds) {
    if (!current) return;
    const s = seconds || 0.8;
    fadeTo(0, s);
    current = null;
    clearTimer();
    fadeId = setTimeout(stopSounds, s * 1000 + 100);
    render();
  }

  function clearTimer() { clearTimeout(timerId); timerId = null; timerSel.value = '0'; }

  // ---------- the panel ----------
  const wrap = document.createElement('div');
  wrap.className = 'sounds';
  wrap.innerHTML = `
    <button class="sounds-toggle" type="button" aria-expanded="false" aria-controls="sounds-panel">
      <span aria-hidden="true">🎧</span> Sleep sounds
    </button>
    <div class="sounds-panel" id="sounds-panel" hidden>
      <p class="sounds-title">Sleep sounds</p>
      <div class="sounds-list" role="group" aria-label="Choose a sound">
        ${SOUNDS.map(s => `<button type="button" data-sound="${s.id}" aria-pressed="false"><span aria-hidden="true">${s.icon}</span> ${s.label}</button>`).join('')}
      </div>
      <label class="sounds-row">Volume
        <input type="range" min="0" max="1" step="0.05" value="${volume}" aria-label="Volume">
      </label>
      <label class="sounds-row">Sleep timer
        <select aria-label="Sleep timer">
          <option value="0">Off</option>
          <option value="15">15 minutes</option>
          <option value="30">30 minutes</option>
          <option value="60">1 hour</option>
        </select>
      </label>
      <button class="sounds-stop" type="button">Stop</button>
      <p class="sounds-note" aria-live="polite"></p>
    </div>`;
  document.body.appendChild(wrap);

  const toggle = wrap.querySelector('.sounds-toggle');
  const panel = wrap.querySelector('.sounds-panel');
  const slider = wrap.querySelector('input[type=range]');
  const timerSel = wrap.querySelector('select');
  const note = wrap.querySelector('.sounds-note');

  toggle.addEventListener('click', () => {
    const open = panel.hidden;
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  });
  wrap.querySelectorAll('[data-sound]').forEach(b =>
    b.addEventListener('click', () => (current === b.dataset.sound ? stop() : play(b.dataset.sound))));
  wrap.querySelector('.sounds-stop').addEventListener('click', () => stop());
  slider.addEventListener('input', () => {
    volume = parseFloat(slider.value);
    localStorage.setItem('lightsout-sound-volume', String(volume));
    if (ctx && current) fadeTo(volume, 0.2);
  });
  timerSel.addEventListener('change', () => {
    clearTimeout(timerId); timerId = null;
    const mins = parseInt(timerSel.value, 10);
    if (mins && current) {
      // fade out over the last 60 seconds
      timerId = setTimeout(() => { stop(60); }, Math.max(0, mins * 60 - 60) * 1000);
    }
    render();
  });

  function render() {
    wrap.querySelectorAll('[data-sound]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sound === current)));
    toggle.classList.toggle('on', !!current);
    const name = current && SOUNDS.find(s => s.id === current).label;
    const mins = parseInt(timerSel.value, 10);
    note.textContent = current
      ? `Playing ${name}${mins ? ` · fades out in ${mins} min` : ''}`
      : 'Pick a sound to start.';
  }
  render();
})();
