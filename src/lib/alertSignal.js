// Sinal sonoro da área do motorista via Web Audio API (sem arquivos externos).
// O navegador exige um gesto do usuário para liberar o áudio: por isso existe
// a função enableAlertSound, chamada no clique do botão "Ativar sinal sonoro".
let audioCtx = null;

export function enableAlertSound() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return false;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx.state === 'running';
}

export function isAlertSoundReady() {
  return !!audioCtx && audioCtx.state === 'running';
}

export function playAlertSignal(beeps = 3) {
  if (!audioCtx || audioCtx.state !== 'running') return false;
  const start = audioCtx.currentTime + 0.05;
  for (let i = 0; i < beeps; i += 1) {
    const at = start + i * 0.55;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, at);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.35, at + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.4);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(at);
    osc.stop(at + 0.45);
  }
  return true;
}