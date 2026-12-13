import type { TypingMetrics } from '../types/game';

export interface KeystrokeEvent {
  timestampSec: number;
  correct: boolean;
}

export interface TypingEngineState {
  target: string;
  typed: string;
  totalKeystrokes: number;
  correctKeystrokes: number;
  incorrectKeystrokes: number;
  highestWpm: number;
  lastKeystrokeSec: number;
  recentKeystrokes: KeystrokeEvent[];
  recentErrorPenalty: number; // 0..1 decaying penalty on mistakes
}

export function createTypingEngine(targetText: string): TypingEngineState {
  return {
    target: targetText.trim().replace(/\s+/g, ' '),
    typed: '',
    totalKeystrokes: 0,
    correctKeystrokes: 0,
    incorrectKeystrokes: 0,
    highestWpm: 0,
    lastKeystrokeSec: -10,
    recentKeystrokes: [],
    recentErrorPenalty: 0,
  };
}

/**
 * Process a new full input string (supports physical keyboards, mobile virtual keyboards,
 * backspace, and single-character typing cleanly without double-counting).
 */
export function applyTypingInput(
  state: TypingEngineState,
  nextInput: string,
  elapsedSec: number
): { state: TypingEngineState; lastCharCorrect: boolean | null; addedCount: number } {
  const clampedNext = nextInput.slice(0, state.target.length);
  const prevLen = state.typed.length;
  const nextLen = clampedNext.length;

  let totalKeystrokes = state.totalKeystrokes;
  let correctKeystrokes = state.correctKeystrokes;
  let incorrectKeystrokes = state.incorrectKeystrokes;
  let recentErrorPenalty = state.recentErrorPenalty;
  let lastCharCorrect: boolean | null = null;
  let lastKeystrokeSec = state.lastKeystrokeSec;
  // Keep keystrokes up to 10s so the exponential decay kernel has zero abrupt window cliff
  const recentKeystrokes = state.recentKeystrokes.filter(
    (k) => elapsedSec - k.timestampSec <= 10.0
  );

  const addedCount = Math.max(0, nextLen - prevLen);

  if (nextLen > prevLen) {
    // Compare each newly added character against target
    for (let i = prevLen; i < nextLen; i++) {
      const expected = state.target[i];
      const actual = clampedNext[i];
      const isCorrect = actual === expected;
      totalKeystrokes += 1;
      if (isCorrect) {
        correctKeystrokes += 1;
        recentErrorPenalty = Math.max(0, recentErrorPenalty - 0.12);
      } else {
        incorrectKeystrokes += 1;
        recentErrorPenalty = Math.min(1, recentErrorPenalty + 0.35);
      }
      recentKeystrokes.push({ timestampSec: elapsedSec, correct: isCorrect });
      lastCharCorrect = isCorrect;
    }
    lastKeystrokeSec = elapsedSec;
  } else if (nextLen < prevLen) {
    // Backspace / deletion
    lastKeystrokeSec = elapsedSec;
  }

  const nextState: TypingEngineState = {
    ...state,
    typed: clampedNext,
    totalKeystrokes,
    correctKeystrokes,
    incorrectKeystrokes,
    lastKeystrokeSec,
    recentKeystrokes,
    recentErrorPenalty,
  };

  const metrics = computeTypingMetrics(nextState, elapsedSec);
  nextState.highestWpm = Math.max(state.highestWpm, metrics.currentWpm, metrics.averageWpm);

  return { state: nextState, lastCharCorrect, addedCount };
}

/**
 * Decay error penalty smoothly over time even when no keys are pressed.
 */
export function tickTypingEngine(state: TypingEngineState, dt: number): TypingEngineState {
  if (state.recentErrorPenalty <= 0) return state;
  return {
    ...state,
    recentErrorPenalty: Math.max(0, state.recentErrorPenalty - dt * 0.45),
  };
}

/**
 * Compute all required real-time typing metrics using standard 5-characters-per-word WPM
 * strictly from correctly typed characters (never inflating WPM from mistakes).
 * Uses a continuous exponentially weighted decay kernel so current WPM transitions fluidly
 * across 20 / 40 / 80 WPM, pauses, and resumptions with zero cliff-drops.
 */
export function computeTypingMetrics(
  state: TypingEngineState,
  elapsedSec: number
): TypingMetrics {
  const { target, typed } = state;
  let correctCharsInText = 0;
  let incorrectCharsInText = 0;

  for (let i = 0; i < typed.length; i++) {
    if (typed[i] === target[i]) {
      correctCharsInText += 1;
    } else {
      incorrectCharsInText += 1;
    }
  }

  // Word analysis
  const targetWords = target.split(' ');
  const totalWords = targetWords.length;

  let correctWords = 0;
  let incorrectWords = 0;
  let totalWordsTyped = 0;

  let charCursor = 0;
  for (let w = 0; w < targetWords.length; w++) {
    const word = targetWords[w];
    const wordStart = charCursor;
    const wordEnd = wordStart + word.length;
    const isLastWord = w === targetWords.length - 1;
    const boundaryEnd = isLastWord ? wordEnd : wordEnd + 1;

    if (typed.length >= boundaryEnd) {
      totalWordsTyped += 1;
      const typedSlice = typed.slice(wordStart, wordEnd);
      const spaceOk = isLastWord || typed[wordEnd] === ' ';
      if (typedSlice === word && spaceOk) {
        correctWords += 1;
      } else {
        incorrectWords += 1;
      }
    }
    charCursor = wordEnd + 1;
  }

  const remainingWords = Math.max(0, totalWords - totalWordsTyped);

  // Average WPM over full race elapsed time (using correct characters in typed text)
  const effectiveElapsedMin = Math.max(elapsedSec, 1.0) / 60;
  const rawAverageWpm =
    elapsedSec > 0.25 ? (correctCharsInText / 5) / effectiveElapsedMin : 0;
  const averageWpm = Math.min(240, Math.round(rawAverageWpm));

  // Continuous Exponentially Weighted Rolling WPM (zero rectangular window cliff jumps!)
  // Integral of exp(-u / tau) over [0, T] = tau * (1 - exp(-T / tau)).
  // At steady rate R chars/sec, sum(exp(-age / tau)) / integral === R => WPM = R * 12 exactly!
  const tau = 2.4;
  const kernelCutoff = 10.0;
  let weightedCorrect = 0;
  let lastCorrectAge = Infinity;

  for (let i = 0; i < state.recentKeystrokes.length; i++) {
    const k = state.recentKeystrokes[i];
    if (!k.correct) continue;
    const age = elapsedSec - k.timestampSec;
    if (age < 0 || age > kernelCutoff) continue;
    weightedCorrect += Math.exp(-age / tau);
    if (age < lastCorrectAge) {
      lastCorrectAge = age;
    }
  }

  const idleSec = Math.max(0, elapsedSec - state.lastKeystrokeSec);
  let smoothedWpm = 0;
  let typingActivity = 0;

  if (weightedCorrect > 0 && lastCorrectAge < 6.0) {
    // Normalize smoothly over elapsed race time (clamped >= 1.15s so the first 1-2 keys ramp smoothly instead of spiking to 200 WPM)
    const effectiveHorizon = Math.min(kernelCutoff, Math.max(1.15, elapsedSec));
    const normIntegral = tau * (1 - Math.exp(-effectiveHorizon / tau));
    const charsPerSec = weightedCorrect / Math.max(0.5, normIntegral);
    const kernelWpm = charsPerSec * 12; // 60 sec / 5 chars per word

    // Smooth S-curve idle throttle release:
    // Full throttle during normal inter-keystroke gaps (up to 0.65s, supporting 18-20 WPM smoothly),
    // then graceful smoothstep taper toward 0 over the next 2.2s when typing stops.
    const idleGraceSec = 0.65;
    const idleFadeSec = 2.2;
    let idleFactor = 1.0;
    if (idleSec > idleGraceSec) {
      const u = Math.min(1, (idleSec - idleGraceSec) / idleFadeSec);
      const smooth = 1 - u * u * (3 - 2 * u);
      idleFactor = smooth;
    }

    smoothedWpm = Math.min(240, kernelWpm * idleFactor);
    if (smoothedWpm < 0.35 && idleSec > idleGraceSec + idleFadeSec * 0.85) {
      smoothedWpm = 0;
    }

    // Active typing throttle engagement (0..1)
    typingActivity = idleFactor * Math.min(1, smoothedWpm / 14);
  }

  const currentWpm = Math.min(240, Math.round(smoothedWpm));

  // Accuracy percentage based on total keystrokes (or 100% before first keystroke)
  const accuracy =
    state.totalKeystrokes === 0
      ? 100
      : Math.max(
          0,
          Math.min(100, Math.round((state.correctKeystrokes / state.totalKeystrokes) * 1000) / 10)
        );

  // Completion percentage requires matching progress through target text
  const completionPct =
    target.length === 0
      ? 100
      : Math.min(100, Math.round((correctCharsInText / target.length) * 1000) / 10);

  // Paragraph complete when typed reaches end of target with >= 92% matching
  const isComplete =
    typed.length >= target.length && incorrectCharsInText <= Math.max(2, Math.floor(target.length * 0.08));

  const highestWpm = Math.max(state.highestWpm, currentWpm, averageWpm);

  return {
    typed,
    target,
    cursorIndex: typed.length,
    currentWpm,
    averageWpm,
    highestWpm,
    accuracy,
    correctChars: correctCharsInText,
    incorrectChars: incorrectCharsInText,
    totalKeystrokes: state.totalKeystrokes,
    correctWords,
    incorrectWords,
    totalWordsTyped,
    remainingWords,
    totalWords,
    completionPct,
    isComplete,
    elapsedSec,
    lastKeystrokeSec: state.lastKeystrokeSec,
    recentErrorPenalty: state.recentErrorPenalty,
    smoothedWpm,
    typingActivity,
  };
}
