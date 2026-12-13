import React, { useState } from 'react';
import { ArrowLeft, Clock, Flag, Gauge, Medal, Play } from 'lucide-react';
import type { TrackId, TypingChallenge, UserProfile } from '../types/game';
import { TRACKS } from '../data/tracks';
import { PRACTICE_PARAGRAPHS } from '../data/paragraphs';

interface TimeTrialScreenProps {
  profile: UserProfile;
  disabledTracks: TrackId[];
  onSelectTrack: (trackId: TrackId) => void;
  onStartTimeTrial: (trackId: TrackId, challenge: TypingChallenge) => void;
  onBack: () => void;
}

export const TimeTrialScreen: React.FC<TimeTrialScreenProps> = ({
  profile,
  disabledTracks,
  onSelectTrack,
  onStartTimeTrial,
  onBack,
}) => {
  const initialTrack: TrackId =
    !disabledTracks.includes(profile.selectedTrackId)
      ? profile.selectedTrackId
      : 'apex-international';
  const [trackId, setTrackId] = useState<TrackId>(initialTrack);

  const selectedTrack = TRACKS.find((t) => t.id === trackId) || TRACKS[0];
  const trackIndex = Math.max(0, TRACKS.findIndex((t) => t.id === trackId));
  const challenge: TypingChallenge =
    PRACTICE_PARAGRAPHS[trackIndex % PRACTICE_PARAGRAPHS.length] || PRACTICE_PARAGRAPHS[0];

  const handleTrackPick = (id: TrackId) => {
    if (disabledTracks.includes(id)) return;
    setTrackId(id);
    onSelectTrack(id);
  };

  return (
    <div className="fixed inset-0 z-20 bg-[#17191D] text-white overflow-y-auto">
      <div className="max-w-5xl mx-auto px-4 md:px-8 py-6">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4 mb-6">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 px-3 py-2 rounded bg-[#24272C] hover:bg-white/10 border border-white/10 text-xs uppercase tracking-wider font-semibold"
            >
              <ArrowLeft className="w-4 h-4" />
              Menu
            </button>
            <div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-[#FF6B2C] font-semibold">
                Solo Clock Attack
              </div>
              <h1 className="font-display text-3xl font-bold uppercase tracking-wide">
                Time Trial Mode
              </h1>
            </div>
          </div>

          <div className="bg-[#24272C] border border-white/10 rounded px-4 py-2 text-right">
            <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0]">Personal Best</div>
            <div className="font-mono text-lg font-bold text-[#35B779]">
              {profile.timeTrialBestSec > 0 ? `${profile.timeTrialBestSec.toFixed(2)}s` : '--.--s'}
            </div>
          </div>
        </div>

        {/* Track Selection */}
        <div className="mb-6">
          <div className="text-xs uppercase tracking-[0.16em] text-[#A5A9B0] font-semibold mb-3">
            Select Racing Circuit
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {TRACKS.map((track) => {
              const disabled = disabledTracks.includes(track.id);
              const active = track.id === trackId;
              return (
                <button
                  key={track.id}
                  disabled={disabled}
                  onClick={() => handleTrackPick(track.id)}
                  className={`text-left p-4 rounded border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#24272C] border-[#FF6B2C]'
                      : 'bg-[#24272C]/70 border-white/10 hover:border-white/25'
                  } ${disabled ? 'opacity-45 cursor-not-allowed' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <span className="font-display text-xl font-bold uppercase tracking-wide text-white leading-tight">
                      {track.shortName}
                    </span>
                    <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-[#17191D] text-[#FF6B2C] border border-[#FF6B2C]/30 shrink-0">
                      {track.atmosphereLabel}
                    </span>
                  </div>
                  <div className="text-xs text-[#A5A9B0] mb-2">{track.location} · {track.totalDistanceM}m</div>
                  <p className="text-xs text-white/75 leading-relaxed mb-3 line-clamp-2">{track.tagline}</p>

                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/10 text-center">
                    <div className="bg-[#17191D] rounded py-1.5 px-2">
                      <div className="text-[10px] uppercase text-[#EAB308] font-semibold">Gold</div>
                      <div className="font-mono text-xs font-bold text-white">&le; {track.timeTrialParSec.gold}s</div>
                    </div>
                    <div className="bg-[#17191D] rounded py-1.5 px-2">
                      <div className="text-[10px] uppercase text-[#C5CCD6] font-semibold">Silver</div>
                      <div className="font-mono text-xs font-bold text-white">&le; {track.timeTrialParSec.silver}s</div>
                    </div>
                    <div className="bg-[#17191D] rounded py-1.5 px-2">
                      <div className="text-[10px] uppercase text-[#FF6B2C] font-semibold">Bronze</div>
                      <div className="font-mono text-xs font-bold text-white">&le; {track.timeTrialParSec.bronze}s</div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Medal Criteria & Challenge Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
          <div className="lg:col-span-2 bg-[#24272C] border border-white/10 rounded p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#A5A9B0] font-semibold">
                <Flag className="w-4 h-4 text-[#FF6B2C]" />
                Official Time Trial Paragraph
              </div>
              <span className="font-mono text-xs text-[#A5A9B0]">
                {challenge.text.split(/\s+/).length} words
              </span>
            </div>
            <p className="font-mono text-sm leading-relaxed text-white/90 bg-[#17191D] border border-white/10 rounded p-4">
              {challenge.text}
            </p>
          </div>

          <div className="bg-[#24272C] border border-white/10 rounded p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#A5A9B0] font-semibold mb-3">
                <Medal className="w-4 h-4 text-[#EAB308]" />
                Par Requirements
              </div>
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between py-1.5 border-b border-white/5">
                  <span className="text-[#EAB308] font-semibold">Gold Medal</span>
                  <span className="font-mono text-white">&le; {selectedTrack.timeTrialParSec.gold}s &amp; 94%+ Acc</span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-white/5">
                  <span className="text-[#C5CCD6] font-semibold">Silver Medal</span>
                  <span className="font-mono text-white">&le; {selectedTrack.timeTrialParSec.silver}s &amp; 88%+ Acc</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-[#FF6B2C] font-semibold">Bronze Medal</span>
                  <span className="font-mono text-white">&le; {selectedTrack.timeTrialParSec.bronze}s &amp; 80%+ Acc</span>
                </div>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-white/10">
              <div className="flex items-center gap-2 text-[11px] text-[#A5A9B0] mb-3">
                <Clock className="w-3.5 h-3.5 text-[#FF6B2C]" />
                Clean solo track — no traffic, pure pace.
              </div>
              <button
                onClick={() => onStartTimeTrial(selectedTrack.id, challenge)}
                className="w-full py-3.5 px-5 rounded bg-[#FF6B2C] hover:bg-[#ff7d47] text-white font-display text-xl uppercase tracking-wider font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <Play className="w-5 h-5 fill-current" />
                Start Time Trial
              </button>
            </div>
          </div>
        </div>

        <div className="bg-[#24272C]/70 border border-white/10 rounded p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#A5A9B0]">
          <span className="flex items-center gap-2">
            <Gauge className="w-4 h-4 text-[#FF6B2C]" />
            Tip: Maintain 95%+ accuracy to unlock maximum top-end aero speed on the main straight.
          </span>
          <span className="font-mono text-white/80">Circuit: {selectedTrack.name}</span>
        </div>
      </div>
    </div>
  );
};
