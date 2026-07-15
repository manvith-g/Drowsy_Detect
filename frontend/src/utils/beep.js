/**
 * Browser-based beep sounds using the Web Audio API.
 * No external audio files needed.
 *
 * Phase 2: Added severity-based beep variants.
 */

let audioContext = null;
let isBeeping = false;

/**
 * Play a short beep tone.
 * Prevents overlapping beeps — calling while already beeping is a no-op.
 *
 * @param {number} frequency - Frequency in Hz (default 880 = A5)
 * @param {number} duration  - Duration in seconds (default 0.25)
 * @param {number} volume    - Volume 0–1 (default 0.5)
 */
export function playBeep(frequency = 880, duration = 0.25, volume = 0.5) {
  if (isBeeping) return;

  try {
    if (!audioContext) {
      audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }

    isBeeping = true;

    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);

    // Fade in quickly, sustain, then fade out
    gainNode.gain.setValueAtTime(0, audioContext.currentTime);
    gainNode.gain.linearRampToValueAtTime(volume, audioContext.currentTime + 0.02);
    gainNode.gain.linearRampToValueAtTime(volume, audioContext.currentTime + duration - 0.05);
    gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + duration);

    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + duration);

    oscillator.onended = () => {
      isBeeping = false;
    };
  } catch (err) {
    console.warn("Beep failed:", err);
    isBeeping = false;
  }
}

/**
 * Play an urgent triple-beep for CRITICAL drowsiness alerts.
 */
export function playAlertBeep() {
  playBeep(880, 0.12, 0.6);
  setTimeout(() => playBeep(1100, 0.12, 0.6), 180);
  setTimeout(() => playBeep(1320, 0.18, 0.7), 360);
}

/**
 * Play a softer single beep for WARNING-level alerts.
 */
export function playWarningBeep() {
  playBeep(660, 0.2, 0.35);
}

/**
 * Play a double warning beep for SLEEPY state.
 * Two short tones in quick succession.
 */
export function playDoubleWarningBeep() {
  playBeep(660, 0.15, 0.4);
  setTimeout(() => playBeep(660, 0.15, 0.4), 220);
}
