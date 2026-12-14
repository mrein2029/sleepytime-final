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
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        if (type === 'brown') { last = (last + 0.02 * white) / 1.02; d[i] = last * 3.5; }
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
  function playRain() {
    const src = loopNoise('white');
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 400;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5000;
    const g = ctx.createGain(); g.gain.value = 0.35;
    src.connect(hp).connect(lp).connect(g).connect(master);

    const low = loopNoise('brown');
    const lg = ctx.createGain(); lg.gain.value = 0.5;
    low.connect(lg).connect(master);

    return () => { src.stop(); low.stop(); };
  }

  function playWaves() {
    const src = loopNoise('brown');
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
    const g = ctx.createGain(); g.gain.value = 0.25;
    src.connect(lp).connect(g).connect(master);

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

  function playLullaby() {
    const verb = reverb(4);
    const wet = ctx.createGain(); wet.gain.value = 0.6;
    const dry = ctx.createGain(); dry.gain.value = 0.5;
    verb.connect(wet).connect(master);
    dry.connect(master);

    // soft pad chords underneath
    const chords = [[220, 277.18, 329.63], [196, 246.94, 293.66], [174.61, 220, 261.63], [196, 246.94, 329.63]];
    // gentle melody notes (A major pentatonic, up high)
    const notes = [440, 493.88, 554.37, 659.25, 739.99, 880];
    let step = 0, alive = true, tid;

    function tone(freq, start, dur, level, type) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
      const e = ctx.createGain();
      e.gain.setValueAtTime(0, start);
      e.gain.linearRampToValueAtTime(level, start + Math.min(1.2, dur / 3));
      e.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      o.connect(e); e.connect(dry); e.connect(verb);
      o.start(start); o.stop(start + dur + 0.1);
    }

    function bar() {
      if (!alive) return;
      const t = ctx.currentTime + 0.05;
      chords[step % chords.length].forEach(f => tone(f, t, 7.5, 0.045, 'sine'));
      for (let i = 0; i < 3; i++) {
        if (Math.random() < 0.75) {
          const f = notes[Math.floor(Math.random() * notes.length)];
          tone(f, t + i * 2 + Math.random() * 0.4, 3, 0.05, 'triangle');
        }
      }
      step++;
      tid = setTimeout(bar, 6000);
    }
    bar();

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
      stopFns.push(PLAYERS[id]());
      fadeTo(volume, 2);
    }, current ? 450 : 0);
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
