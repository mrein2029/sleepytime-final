// Sleep sounds: calm background audio made right in the browser (no files to download).
// Three sounds: gentle rain, ocean waves and a soft lullaby. Includes volume and a
// sleep timer that slowly fades the sound out.
(function () {
  const SOUNDS = [
    { id: 'piano', label: 'Sleep piano', icon: '🎹' },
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
  function playPiano(out) {
    // Slow, soft instrumental sleep music: gentle piano notes over a warm pad.
    // No noise at all. An original 8-chord progression that loops.
    const room = reverb(4);
    const wet = ctx.createGain(); wet.gain.value = 0.7;
    const dry = ctx.createGain(); dry.gain.value = 0.9;
    const mellow = ctx.createBiquadFilter(); mellow.type = 'lowpass'; mellow.frequency.value = 2400;
    mellow.connect(dry).connect(out);
    mellow.connect(room); room.connect(wet).connect(out);

    const hz = m => 440 * Math.pow(2, (m - 69) / 12);   // note number to pitch
    // chords as note numbers (bass, then upper notes), in a calm D major / B minor
    const chords = [
      [50, 62, 66, 69, 73], [47, 62, 66, 69, 71], [43, 59, 62, 66, 69], [45, 61, 64, 69, 71],
      [50, 62, 66, 69, 76], [54, 61, 66, 69, 73], [43, 59, 62, 67, 71], [45, 61, 64, 67, 69],
    ];
    const barLen = 5.2;   // seconds per chord, very slow
    let alive = true, tid, bar = 0;

    function pianoNote(m, t, level) {
      // soft piano-like tone: a pure note plus a little shimmer, gentle start, long fade
      const f = hz(m);
      [[1, 1], [2, 0.18], [3, 0.05]].forEach(([mult, amt]) => {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * mult;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(level * amt, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5 / mult);
        o.connect(g).connect(mellow);
        o.start(t); o.stop(t + 4.6);
      });
    }

    function pad(notes, t) {
      // warm background chord that swells in and out
      notes.forEach(m => {
        [-4, 4].forEach(cents => {
          const o = ctx.createOscillator(); o.type = 'triangle';
          o.frequency.value = hz(m - 12); o.detune.value = cents;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.012, t + barLen * 0.45);
          g.gain.linearRampToValueAtTime(0.0001, t + barLen + 1);
          o.connect(g).connect(mellow);
          o.start(t); o.stop(t + barLen + 1.1);
        });
      });
    }

    function play() {
      if (!alive) return;
      const t = ctx.currentTime + 0.05;
      const [bass, ...upper] = chords[bar % chords.length];
      pianoNote(bass - 12, t, 0.09);
      pad(upper.slice(0, 3), t);
      // a slow broken chord, then one soft melody note near the end of the bar
      const order = [0, 2, 1, 3];
      order.forEach((k, i) => pianoNote(upper[k], t + 0.6 + i * 0.85 + Math.random() * 0.06, 0.06));
      if (Math.random() < 0.7) pianoNote(upper[3] + 12 - (Math.random() < 0.5 ? 2 : 0), t + 4.1, 0.045);
      bar++;
      tid = setTimeout(play, barLen * 1000);
    }
    play();

    return () => { alive = false; clearTimeout(tid); };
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

  const PLAYERS = { piano: playPiano, waves: playWaves, lullaby: playLullaby };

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
