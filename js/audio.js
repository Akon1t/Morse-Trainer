(function (MT) {
  'use strict';

  let ctx = null;
  let activeNodes = [];
  let keyOsc = null;
  let keyGain = null;
  let flashRaf = null;
  let endTimer = null;
  let playResolve = null;
  let activeOnElement = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function createNoiseBuffer(audioCtx) {
    const length = audioCtx.sampleRate * 2;
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  function stop() {
    if (flashRaf) {
      cancelAnimationFrame(flashRaf);
      flashRaf = null;
    }
    if (endTimer) {
      clearTimeout(endTimer);
      endTimer = null;
    }
    for (const node of activeNodes) {
      try {
        if (node.stop) node.stop();
        if (node.disconnect) node.disconnect();
      } catch {
        // already stopped
      }
    }
    activeNodes = [];
    if (navigator.vibrate) {
      try { navigator.vibrate(0); } catch {}
    }
    if (MT.ui && MT.ui.lamp) MT.ui.lamp(false);
    keyUp();
    if (activeOnElement) {
      const cb = activeOnElement;
      activeOnElement = null;
      try { cb(-1); } catch {}
    }
    if (playResolve) {
      const fn = playResolve;
      playResolve = null;
      fn();
    }
  }

  function play(schedule, opts) {
    stop();
    const withNoise = Boolean(opts && opts.noise);
    const onElement = opts && typeof opts.onElement === 'function' ? opts.onElement : null;
    const s = MT.state.settings;
    const elements = (schedule && schedule.elements) || [];
    const totalSec = (schedule && schedule.total) || 0;
    if (!elements.length) return Promise.resolve();

    return new Promise((resolve) => {
      playResolve = resolve;
      activeOnElement = onElement;
      const startOffset = 0.05;
      const ac = (s.sound || (withNoise && s.noise > 0)) ? ensure() : null;
      const startWallMs = performance.now() + startOffset * 1000;

      if (ac && s.sound) {
        const startCtx = ac.currentTime + startOffset;
        const toneBus = ac.createGain();
        toneBus.gain.setValueAtTime(1, startCtx);

        const qsbGain = ac.createGain();
        if (s.qsb) {
          const depth = MT.clamp(s.qsbDepth, 0.1, 0.9);
          const base = 1 - depth * 0.5;
          qsbGain.gain.setValueAtTime(base, startCtx);
          const lfo = ac.createOscillator();
          const lfoGain = ac.createGain();
          lfo.type = 'sine';
          lfo.frequency.setValueAtTime(0.15 + Math.random() * 0.25, startCtx);
          lfoGain.gain.setValueAtTime(depth * 0.5, startCtx);
          lfo.connect(lfoGain);
          lfoGain.connect(qsbGain.gain);
          lfo.start(startCtx);
          lfo.stop(startCtx + totalSec + 0.3);
          activeNodes.push(lfo, lfoGain);
        } else {
          qsbGain.gain.setValueAtTime(1, startCtx);
        }

        toneBus.connect(qsbGain);
        qsbGain.connect(ac.destination);
        activeNodes.push(toneBus, qsbGain);

        const vol = Math.max(s.volume * 0.45, 0.0001);
        for (const el of elements) {
          const t0 = startCtx + el.t;
          const ramp = Math.min(0.005, el.dur / 4);
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(s.freq, t0);
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(vol, t0 + ramp);
          gain.gain.setValueAtTime(vol, t0 + Math.max(ramp, el.dur - ramp));
          gain.gain.linearRampToValueAtTime(0.0001, t0 + el.dur);
          osc.connect(gain);
          gain.connect(toneBus);
          osc.start(t0);
          osc.stop(t0 + el.dur + 0.02);
          activeNodes.push(osc, gain);
        }
      }

      if (ac && withNoise && s.noise > 0) {
        const startCtx = ac.currentTime + startOffset;
        const src = ac.createBufferSource();
        src.buffer = createNoiseBuffer(ac);
        src.loop = true;
        const bp = ac.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(s.freq, startCtx);
        bp.Q.setValueAtTime(1, startCtx);
        const nGain = ac.createGain();
        const level = Math.max((s.noise / 100) * 0.6 * s.volume, 0.0001);
        nGain.gain.setValueAtTime(level, startCtx);
        src.connect(bp);
        bp.connect(nGain);
        nGain.connect(ac.destination);
        src.start(startCtx);
        src.stop(startCtx + totalSec + 0.25);
        activeNodes.push(src, bp, nGain);
      }

      if (s.vibrate && navigator.vibrate) {
        const pat = MT.vibrationPattern(schedule);
        if (pat.length) {
          try { navigator.vibrate(pat); } catch {}
        }
      }

      if ((s.flash && MT.ui && MT.ui.lamp) || onElement) {
        let lastIdx = -2;
        const tick = () => {
          const elapsed = (performance.now() - startWallMs) / 1000;
          let idx = -1;
          for (let i = 0; i < elements.length; i++) {
            const el = elements[i];
            if (elapsed >= el.t && elapsed <= el.t + el.dur) {
              idx = i;
              break;
            }
          }
          if (s.flash && MT.ui && MT.ui.lamp) {
            MT.ui.lamp(idx >= 0);
          }
          if (onElement && idx !== lastIdx) {
            lastIdx = idx;
            try { onElement(idx); } catch {}
          }
          if (elapsed <= totalSec + 0.05) {
            flashRaf = requestAnimationFrame(tick);
          } else {
            if (s.flash && MT.ui && MT.ui.lamp) MT.ui.lamp(false);
            if (onElement && lastIdx !== -1) {
              lastIdx = -1;
              try { onElement(-1); } catch {}
            }
            flashRaf = null;
          }
        };
        flashRaf = requestAnimationFrame(tick);
      }

      const endMs = Math.max(0, (startOffset + totalSec) * 1000 + 30);
      endTimer = setTimeout(() => {
        endTimer = null;
        if (MT.ui && MT.ui.lamp) MT.ui.lamp(false);
        if (activeOnElement) {
          const cb = activeOnElement;
          activeOnElement = null;
          try { cb(-1); } catch {}
        }
        const fn = playResolve;
        playResolve = null;
        if (fn) fn();
      }, endMs);
    });
  }

  function playText(text, opts) {
    return play(MT.buildSchedule(text, MT.state.settings), opts);
  }

  function playCode(code, opts) {
    return play(MT.buildScheduleFromCode(code, MT.state.settings), opts);
  }

  function keyDown() {
    const s = MT.state.settings;
    if (s.sound) {
      const ac = ensure();
      if (ac && !keyOsc) {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        const vol = Math.max(s.volume * 0.45, 0.0001);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(s.freq, ac.currentTime);
        gain.gain.setValueAtTime(0.0001, ac.currentTime);
        gain.gain.linearRampToValueAtTime(vol, ac.currentTime + 0.005);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start();
        keyOsc = osc;
        keyGain = gain;
      }
    }
    if (s.vibrate && navigator.vibrate) {
      try { navigator.vibrate(10000); } catch {}
    }
    if (s.flash && MT.ui && MT.ui.lamp) MT.ui.lamp(true);
  }

  function keyUp() {
    if (keyOsc && ctx) {
      const osc = keyOsc;
      const gain = keyGain;
      keyOsc = null;
      keyGain = null;
      const now = ctx.currentTime;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now);
        gain.gain.linearRampToValueAtTime(0.0001, now + 0.006);
        osc.stop(now + 0.015);
        setTimeout(() => {
          try { osc.disconnect(); gain.disconnect(); } catch {}
        }, 40);
      } catch {}
    }
    if (navigator.vibrate) {
      try { navigator.vibrate(0); } catch {}
    }
    if (MT.ui && MT.ui.lamp) MT.ui.lamp(false);
  }

  function downloadWav(text) {
    const sched = MT.buildSchedule(text, MT.state.settings);
    if (!sched.elements.length) return false;
    const bytes = MT.renderWav(sched, {
      freq: MT.state.settings.freq,
      volume: MT.state.settings.volume
    });
    const blob = new Blob([bytes], { type: 'audio/wav' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'morse.wav';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  }

  function playPileup(stations) {
    stop();
    const list = Array.isArray(stations) ? stations : [];
    if (!list.length) return Promise.resolve();
    const s = MT.state.settings;
    const ac = ensure();
    const startOffset = 0.05;
    let maxEndSec = 0;

    return new Promise((resolve) => {
      playResolve = resolve;
      const startCtx = ac ? ac.currentTime + startOffset : 0;

      for (const st of list) {
        const sched = MT.buildSchedule(st.text, s);
        const delay = Number(st.delaySec) || 0;
        const endSec = delay + sched.total;
        if (endSec > maxEndSec) maxEndSec = endSec;
        if (!ac || !s.sound) continue;

        const freq = MT.clamp(s.freq + (Number(st.freqOffset) || 0), 300, 1400);
        const vol = Math.max(s.volume * 0.42 * (Number(st.gainScale) || 1), 0.0001);
        for (const el of sched.elements) {
          const t0 = startCtx + delay + el.t;
          const ramp = Math.min(0.005, el.dur / 4);
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t0);
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(vol, t0 + ramp);
          gain.gain.setValueAtTime(vol, t0 + Math.max(ramp, el.dur - ramp));
          gain.gain.linearRampToValueAtTime(0.0001, t0 + el.dur);
          osc.connect(gain);
          gain.connect(ac.destination);
          osc.start(t0);
          osc.stop(t0 + el.dur + 0.02);
          activeNodes.push(osc, gain);
        }
      }

      if (ac && s.sound) {
        const noisePct = Math.max(s.noise || 0, 15);
        const src = ac.createBufferSource();
        src.buffer = createNoiseBuffer(ac);
        src.loop = true;
        const bp = ac.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(s.freq, startCtx);
        bp.Q.setValueAtTime(0.9, startCtx);
        const nGain = ac.createGain();
        const level = Math.max((noisePct / 100) * 0.5 * s.volume, 0.0001);
        nGain.gain.setValueAtTime(level, startCtx);
        src.connect(bp);
        bp.connect(nGain);
        nGain.connect(ac.destination);
        src.start(startCtx);
        src.stop(startCtx + maxEndSec + 0.25);
        activeNodes.push(src, bp, nGain);
      }

      endTimer = setTimeout(() => {
        endTimer = null;
        const fn = playResolve;
        playResolve = null;
        if (fn) fn();
      }, Math.max(0, (startOffset + maxEndSec) * 1000 + 40));
    });
  }

  window.addEventListener('blur', () => { keyUp(); });

  MT.audio = { ensure, play, playText, playCode, playPileup, stop, keyDown, keyUp, downloadWav };
})(window.MT = window.MT || {});
