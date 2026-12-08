window.AgentSound = (() => {
  let ctx = null;
  function getCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, startOffset, duration, gainPeak = 0.08, type = 'sine') {
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime + startOffset;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playApproval() {
    tone(784, 0, 0.14, 0.075, 'sine');
    tone(1046.5, 0.1, 0.22, 0.08, 'sine');
  }

  function playDanger() {
    tone(440, 0, 0.14, 0.09, 'triangle');
    tone(330, 0.12, 0.2, 0.09, 'triangle');
  }

  function playComplete() {
    tone(523.25, 0, 0.14, 0.06, 'triangle');
    tone(659.25, 0.08, 0.16, 0.06, 'triangle');
    tone(783.99, 0.16, 0.24, 0.065, 'sine');
  }

  function playClick() {
    tone(620, 0, 0.055, 0.04, 'sine');
  }

  function playPomodoro() {
    tone(880, 0, 0.16, 0.07, 'sine');
    tone(1174.6, 0.14, 0.26, 0.075, 'sine');
  }

  return { playApproval, playDanger, playComplete, playClick, playPomodoro };
})();
