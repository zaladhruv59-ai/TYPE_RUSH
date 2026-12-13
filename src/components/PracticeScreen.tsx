import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Flame, RotateCcw, Shuffle, Newspaper } from 'lucide-react';
import type {
  NewsCategory,
  PracticeDifficulty,
  TypingChallenge,
} from '../types/game';
import { pickPracticeChallenge, NEWS_CATEGORIES } from '../data/paragraphs';
import { fetchNewsByCategory } from '../services/api';
import {
  applyTypingInput,
  computeTypingMetrics,
  createTypingEngine,
} from '../engine/typingEngine';
import { soundEngine } from '../audio/soundEngine';

export interface PracticeCompletionPayload {
  id: string;
  averageWpm: number;
  highestWpm: number;
  accuracy: number;
  durationSec: number;
  correctChars: number;
  incorrectChars: number;
  totalWordsTyped: number;
  title: string;
}

interface PracticeScreenProps {
  initialChallenge?: TypingChallenge | null;
  customChallenges?: TypingChallenge[];
  personalBestWpm: number;
  onUpdatePersonalBest: (wpm: number) => void;
  onCompletePractice?: (payload: PracticeCompletionPayload) => void;
  onBack: () => void;
}

export const PracticeScreen: React.FC<PracticeScreenProps> = ({
  initialChallenge,
  customChallenges = [],
  personalBestWpm,
  onUpdatePersonalBest,
  onCompletePractice,
  onBack,
}) => {
  const [difficulty, setDifficulty] = useState<PracticeDifficulty>(
    initialChallenge?.difficulty || 'intermediate'
  );
  const [durationPreset, setDurationPreset] = useState<number>(60);
  const [customSeconds, setCustomSeconds] = useState<number>(90);
  const [useCustomDuration, setUseCustomDuration] = useState(false);
  const [sourceMode, setSourceMode] = useState<'paragraph' | 'news'>(
    initialChallenge?.isLiveNews || initialChallenge?.isCached ? 'news' : 'paragraph'
  );
  const [newsCategory, setNewsCategory] = useState<NewsCategory>('Technology');
  const [loadingNews, setLoadingNews] = useState(false);

  const [challenge, setChallenge] = useState<TypingChallenge>(
    initialChallenge || pickPracticeChallenge('intermediate')
  );
  const [engine, setEngine] = useState(() =>
    createTypingEngine((initialChallenge || pickPracticeChallenge('intermediate')).text)
  );
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const submittedRef = useRef(false);
  const activeDuration = useCustomDuration ? Math.max(15, Math.min(600, customSeconds)) : durationPreset;

  const resetSession = (nextChallenge: TypingChallenge) => {
    submittedRef.current = false;
    setChallenge(nextChallenge);
    setEngine(createTypingEngine(nextChallenge.text));
    setStarted(false);
    setFinished(false);
    setElapsedSec(0);
    setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 40);
  };

  const loadNewParagraph = async (nextDiff = difficulty, nextSource = sourceMode, nextCat = newsCategory) => {
    if (nextSource === 'news') {
      setLoadingNews(true);
      const res = await fetchNewsByCategory(nextCat);
      setLoadingNews(false);
      if (res.items.length > 0) {
        const pick = res.items[Math.floor(Math.random() * res.items.length)];
        resetSession(pick);
        return;
      }
    }
    const matchingCustom = customChallenges.filter(
      (c) => c.difficulty === nextDiff && c.id !== challenge.id
    );
    if (matchingCustom.length > 0 && Math.random() < 0.45) {
      resetSession(matchingCustom[Math.floor(Math.random() * matchingCustom.length)]);
      return;
    }
    resetSession(pickPracticeChallenge(nextDiff, [challenge.id]));
  };

  useEffect(() => {
    if (!started || finished) return;
    const interval = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 0.2;
        if (next >= activeDuration) {
          setFinished(true);
          return activeDuration;
        }
        return next;
      });
    }, 200);
    return () => clearInterval(interval);
  }, [started, finished, activeDuration]);

  const metrics = computeTypingMetrics(engine, elapsedSec);
  const timeLeftSec = Math.max(0, Math.ceil(activeDuration - elapsedSec));

  useEffect(() => {
    if (!finished) return;
    if (metrics.averageWpm > personalBestWpm) {
      onUpdatePersonalBest(metrics.averageWpm);
    }
    if (!submittedRef.current && metrics.correctChars >= 10 && onCompletePractice) {
      submittedRef.current = true;
      onCompletePractice({
        id: `prac_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        averageWpm: metrics.averageWpm,
        highestWpm: metrics.highestWpm,
        accuracy: metrics.accuracy,
        durationSec: Math.max(1, Math.round(elapsedSec)),
        correctChars: metrics.correctChars,
        incorrectChars: metrics.incorrectChars,
        totalWordsTyped: metrics.totalWordsTyped,
        title: challenge.title,
      });
    }
  }, [
    finished,
    metrics.averageWpm,
    metrics.highestWpm,
    metrics.accuracy,
    metrics.correctChars,
    metrics.incorrectChars,
    metrics.totalWordsTyped,
    personalBestWpm,
    elapsedSec,
    challenge.title,
    onUpdatePersonalBest,
    onCompletePractice,
  ]);

  const handleInput = (value: string) => {
    if (finished) return;
    const nowElapsed = started ? elapsedSec : 0.05;
    if (!started && value.length > 0) {
      setStarted(true);
    }
    const res = applyTypingInput(engine, value, Math.max(0.1, nowElapsed));
    setEngine(res.state);
    if (res.lastCharCorrect !== null) {
      soundEngine.playKeystroke(res.lastCharCorrect);
    }
    const updatedMetrics = computeTypingMetrics(res.state, Math.max(0.2, nowElapsed));
    if (updatedMetrics.isComplete) {
      setFinished(true);
      soundEngine.playFinish(true);
    }
  };

  return (
    <div className="fixed inset-0 z-10 bg-[#17191D]/96 overflow-y-auto p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="h-10 px-4 rounded-md bg-[#24272C] hover:bg-[#2F343D] border border-[#343942] text-sm font-medium text-white inline-flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Home</span>
            </button>
            <div>
              <h1 className="font-display font-bold text-3xl text-white leading-none">
                PRACTICE TRACK
              </h1>
              <p className="text-xs text-[#A5A9B0] mt-1 inline-flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-[#FF6B2C]" />
                <span>60s+ completed sessions earn Rush Coins, Rush Points & count toward your Daily Streak</span>
              </p>
            </div>
          </div>

          <div className="bg-[#24272C] border border-[#323740] rounded-md px-4 py-2 text-right">
            <div className="text-[11px] uppercase tracking-wider text-[#A5A9B0]">Personal Best</div>
            <div className="font-mono-num text-lg font-bold text-[#FF6B2C]">
              {personalBestWpm} WPM
            </div>
          </div>
        </div>

        {/* Practice Configuration Strip */}
        <div className="bg-[#24272C] border border-[#323740] rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
          {/* Difficulty */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-[#A5A9B0] mr-1">Difficulty</span>
            {(['beginner', 'intermediate', 'advanced'] as PracticeDifficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setDifficulty(d);
                  setSourceMode('paragraph');
                  loadNewParagraph(d, 'paragraph');
                }}
                className={`h-8 px-3 rounded text-xs font-medium capitalize cursor-pointer ${
                  difficulty === d && sourceMode === 'paragraph'
                    ? 'bg-[#FF6B2C] text-white'
                    : 'bg-[#17191D] text-[#A5A9B0] hover:text-white'
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          {/* Duration */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-[#A5A9B0] mr-1">Timer</span>
            {[30, 60, 120].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => {
                  setUseCustomDuration(false);
                  setDurationPreset(sec);
                  resetSession(challenge);
                }}
                className={`h-8 px-3 rounded text-xs font-mono-num font-medium cursor-pointer ${
                  !useCustomDuration && durationPreset === sec
                    ? 'bg-[#FF6B2C] text-white'
                    : 'bg-[#17191D] text-[#A5A9B0] hover:text-white'
                }`}
              >
                {sec === 120 ? '2 min' : `${sec}s`}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setUseCustomDuration(true);
                resetSession(challenge);
              }}
              className={`h-8 px-3 rounded text-xs font-medium cursor-pointer ${
                useCustomDuration
                  ? 'bg-[#FF6B2C] text-white'
                  : 'bg-[#17191D] text-[#A5A9B0] hover:text-white'
              }`}
            >
              Custom
            </button>
            {useCustomDuration && (
              <input
                type="number"
                min={15}
                max={600}
                aria-label="Custom duration seconds"
                value={customSeconds}
                onChange={(e) => setCustomSeconds(Number(e.target.value) || 60)}
                className="w-16 h-8 px-2 rounded bg-[#17191D] border border-[#3A404A] font-mono-num text-xs text-white"
              />
            )}
          </div>

          {/* Source Switch: Paragraphs vs News */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSourceMode('paragraph');
                loadNewParagraph(difficulty, 'paragraph');
              }}
              className="h-8 px-3 rounded bg-[#17191D] hover:bg-[#2F343D] border border-[#343942] text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5 text-[#FF6B2C]" />
              <span>Random Text</span>
            </button>
            <select
              aria-label="Practice news category"
              value={newsCategory}
              onChange={(e) => {
                const cat = e.target.value as NewsCategory;
                setNewsCategory(cat);
                setSourceMode('news');
                loadNewParagraph(difficulty, 'news', cat);
              }}
              className="h-8 px-2.5 rounded bg-[#17191D] border border-[#343942] text-xs text-white"
            >
              {NEWS_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  News: {c}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setSourceMode('news');
                loadNewParagraph(difficulty, 'news', newsCategory);
              }}
              className="h-8 px-3 rounded bg-[#17191D] hover:bg-[#2F343D] border border-[#343942] text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Newspaper className="w-3.5 h-3.5 text-[#35B779]" />
              <span>{loadingNews ? 'Loading...' : 'Load News'}</span>
            </button>
          </div>
        </div>

        {/* Live Telemetry Counters */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
          <div className="bg-[#24272C] border border-[#323740] rounded-md p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-[#A5A9B0]">Time Left</div>
            <div className="font-mono-num text-2xl font-bold text-white">{timeLeftSec}s</div>
          </div>
          <div className="bg-[#24272C] border border-[#323740] rounded-md p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-[#A5A9B0]">Current WPM</div>
            <div className="font-mono-num text-2xl font-bold text-[#FF6B2C]">{metrics.currentWpm}</div>
          </div>
          <div className="bg-[#24272C] border border-[#323740] rounded-md p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-[#A5A9B0]">Average WPM</div>
            <div className="font-mono-num text-2xl font-bold text-white">{metrics.averageWpm}</div>
          </div>
          <div className="bg-[#24272C] border border-[#323740] rounded-md p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-[#A5A9B0]">Accuracy</div>
            <div className="font-mono-num text-2xl font-bold text-[#35B779]">{metrics.accuracy}%</div>
          </div>
          <div className="bg-[#24272C] border border-[#323740] rounded-md p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-[#A5A9B0]">Correct Words</div>
            <div className="font-mono-num text-2xl font-bold text-white">{metrics.correctWords}</div>
          </div>
          <div className="bg-[#24272C] border border-[#323740] rounded-md p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-[#A5A9B0]">Progress</div>
            <div className="font-mono-num text-2xl font-bold text-white">{Math.round(metrics.completionPct)}%</div>
          </div>
        </div>

        {/* Typing Deck */}
        <div
          onClick={() => inputRef.current?.focus({ preventScroll: true })}
          className="bg-[#24272C] border border-[#323740] rounded-md p-5 md:p-6 space-y-4 cursor-text"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A5A9B0] border-b border-[#323740] pb-3">
            <span className="font-semibold text-white">{challenge.title}</span>
            <span>
              {challenge.source} · {challenge.publishedAt}
              {challenge.isCached ? ' · Cached Challenge' : challenge.isLiveNews ? ' · Live News' : ''}
            </span>
          </div>

          <p className="font-mono-num text-lg md:text-xl leading-relaxed select-none">
            {metrics.target.split('').map((ch, idx) => {
              const typedChar = metrics.typed[idx];
              const isCursor = idx === metrics.cursorIndex;
              if (typedChar !== undefined) {
                return (
                  <span
                    key={idx}
                    className={typedChar === ch ? 'text-[#35B779]' : 'text-white bg-[#E5484D]/80 rounded-xs'}
                  >
                    {ch}
                  </span>
                );
              }
              return (
                <span
                  key={idx}
                  className={
                    isCursor
                      ? 'text-white border-b-2 border-[#FF6B2C] bg-[#FF6B2C]/20'
                      : 'text-[#A5A9B0]'
                  }
                >
                  {ch}
                </span>
              );
            })}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <input
              ref={inputRef}
              type="text"
              autoFocus
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              disabled={finished}
              value={metrics.typed}
              onChange={(e) => handleInput(e.target.value)}
              placeholder="Begin typing to start the practice timer..."
              className="flex-1 min-w-[240px] h-11 px-4 rounded-md bg-[#17191D] border border-[#3C424D] focus:border-[#FF6B2C] focus:outline-none font-mono-num text-base text-white placeholder-[#7A808A]"
            />
            <button
              type="button"
              onClick={() => resetSession(challenge)}
              className="h-11 px-4 rounded-md bg-[#17191D] hover:bg-[#2F343D] border border-[#3C424D] text-sm font-medium text-white inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset</span>
            </button>
          </div>

          {finished && (
            <div className="bg-[#17191D] border border-[#35B779]/50 rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-display font-bold text-xl text-[#35B779]">
                  PRACTICE SESSION COMPLETE
                </div>
                <p className="text-sm text-[#A5A9B0]">
                  Average {metrics.averageWpm} WPM · Peak {metrics.highestWpm} WPM · {metrics.accuracy}% Accuracy · {metrics.correctWords} Correct Words
                </p>
              </div>
              <button
                type="button"
                onClick={() => loadNewParagraph()}
                className="h-10 px-5 rounded-md bg-[#FF6B2C] hover:bg-[#ff7d46] text-sm font-semibold text-white cursor-pointer"
              >
                Next Challenge
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
