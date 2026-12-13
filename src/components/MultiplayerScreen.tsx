import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Copy,
  Check,
  Users,
  Play,
  RefreshCw,
  LogOut,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { MultiplayerRoomState, UserProfile } from '../types/game';
import type { WsConnectionStatus } from '../services/multiplayerClient';
import { fetchPublicRooms } from '../services/api';
import { CAR_MAP } from '../data/cars';

interface MultiplayerScreenProps {
  profile: UserProfile;
  connectionStatus: WsConnectionStatus;
  room: MultiplayerRoomState | null;
  myPlayerId: string | null;
  errorMessage: string | null;
  onQuickMatchmake: () => void;
  onCreateRoom: (isPublic: boolean) => void;
  onJoinRoom: (code: string) => void;
  onToggleReady: (ready: boolean) => void;
  onStartRace: () => void;
  onLeaveRoom: () => void;
  onBack: () => void;
}

export const MultiplayerScreen: React.FC<MultiplayerScreenProps> = ({
  profile,
  connectionStatus,
  room,
  myPlayerId,
  errorMessage,
  onQuickMatchmake,
  onCreateRoom,
  onJoinRoom,
  onToggleReady,
  onStartRace,
  onLeaveRoom,
  onBack,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [publicRooms, setPublicRooms] = useState<
    Array<{ code: string; playerCount: number; maxPlayers: number; hostName: string; challengeTitle: string }>
  >([]);

  const refreshPublicRooms = async () => {
    const list = await fetchPublicRooms();
    setPublicRooms(list);
  };

  useEffect(() => {
    if (!room) {
      refreshPublicRooms();
    }
  }, [room]);

  const myPlayer = room?.players.find((p) => p.id === myPlayerId);

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setCopiedCode(true);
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
              onClick={() => {
                if (room) onLeaveRoom();
                onBack();
              }}
              className="h-10 px-4 rounded-md bg-[#24272C] hover:bg-[#2F343D] border border-[#343942] text-sm font-medium text-white inline-flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Home</span>
            </button>
            <div>
              <h1 className="font-display font-bold text-3xl text-white leading-none">
                ONLINE MULTIPLAYER
              </h1>
              <p className="text-xs text-[#A5A9B0] mt-1">
                Authoritative WebSocket rooms · Up to 8 live human drivers · Synchronized countdown
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-[#24272C] border border-[#323740] rounded-md px-3.5 py-2 text-xs">
            {connectionStatus === 'connected' ? (
              <Wifi className="w-4 h-4 text-[#35B779]" />
            ) : (
              <WifiOff className="w-4 h-4 text-[#FF6B2C]" />
            )}
            <span className="capitalize font-medium text-white">
              Server: {connectionStatus}
            </span>
          </div>
        </div>

        {errorMessage && (
          <div className="bg-[#E5484D]/15 border border-[#E5484D]/50 rounded-md px-4 py-3 text-sm text-white">
            {errorMessage}
          </div>
        )}

        {!room ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Create / Matchmake / Join Controls */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-[#24272C] border border-[#323740] rounded-md p-5 space-y-4">
                <div>
                  <h2 className="font-display font-bold text-2xl text-white">
                    RACE ONLINE AS {profile.username.toUpperCase()}
                  </h2>
                  <p className="text-sm text-[#A5A9B0] mt-1">
                    Open a second browser tab or share a private room code to race real opponents with server-verified WPM and standings.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    disabled={connectionStatus !== 'connected'}
                    onClick={onQuickMatchmake}
                    className="h-11 px-4 rounded-md bg-[#FF6B2C] hover:bg-[#ff7d46] text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
                  >
                    Quick Matchmaking
                  </button>
                  <button
                    type="button"
                    disabled={connectionStatus !== 'connected'}
                    onClick={() => onCreateRoom(true)}
                    className="h-11 px-4 rounded-md bg-[#17191D] hover:bg-[#2F343D] border border-[#3A404A] text-sm font-medium text-white cursor-pointer disabled:opacity-50"
                  >
                    Create Public Room
                  </button>
                  <button
                    type="button"
                    disabled={connectionStatus !== 'connected'}
                    onClick={() => onCreateRoom(false)}
                    className="h-11 px-4 rounded-md bg-[#17191D] hover:bg-[#2F343D] border border-[#3A404A] text-sm font-medium text-white cursor-pointer disabled:opacity-50"
                  >
                    Create Private Room
                  </button>
                </div>
              </div>

              {/* Join Private Room by Code */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (joinCode.trim().length >= 4) {
                    onJoinRoom(joinCode.trim().toUpperCase());
                  }
                }}
                className="bg-[#24272C] border border-[#323740] rounded-md p-5 space-y-3"
              >
                <label htmlFor="mp-room-code" className="block text-sm font-semibold text-white">
                  Join by Room Code
                </label>
                <div className="flex gap-2.5">
                  <input
                    id="mp-room-code"
                    type="text"
                    maxLength={8}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="Enter 6-character code (e.g. K7M4PX)"
                    className="flex-1 h-11 px-3.5 rounded-md bg-[#17191D] border border-[#3C424D] font-mono-num uppercase text-sm text-white placeholder-[#7A808A] focus:outline-none focus:border-[#FF6B2C]"
                  />
                  <button
                    type="submit"
                    disabled={connectionStatus !== 'connected' || joinCode.trim().length < 4}
                    className="h-11 px-5 rounded-md bg-[#FF6B2C] hover:bg-[#ff7d46] text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
                  >
                    Join Room
                  </button>
                </div>
              </form>
            </div>

            {/* Public Lobbies List */}
            <div className="lg:col-span-5 bg-[#24272C] border border-[#323740] rounded-md p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-bold text-xl text-white">OPEN PUBLIC LOBBIES</h2>
                  <button
                    type="button"
                    aria-label="Refresh public lobbies"
                    onClick={refreshPublicRooms}
                    className="h-8 w-8 rounded bg-[#17191D] hover:bg-[#2F343D] border border-[#343942] text-white flex items-center justify-center cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>

                {publicRooms.length === 0 ? (
                  <p className="text-sm text-[#A5A9B0] py-6 text-center">
                    No open public rooms waiting right now. Create one or click Quick Matchmaking to open a fresh grid.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {publicRooms.map((r) => (
                      <div
                        key={r.code}
                        className="bg-[#17191D] border border-[#2E333B] rounded-md p-3 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-mono-num text-sm font-bold text-white">
                            {r.code} · {r.hostName}
                          </div>
                          <div className="text-xs text-[#A5A9B0]">
                            {r.playerCount}/{r.maxPlayers} drivers · {r.challengeTitle}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onJoinRoom(r.code)}
                          className="h-8 px-3 rounded bg-[#FF6B2C] hover:bg-[#ff7d46] text-xs font-semibold text-white cursor-pointer"
                        >
                          Join
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Active Multiplayer Waiting Room */
          <div className="bg-[#24272C] border border-[#323740] rounded-md p-5 md:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#323740] pb-4">
              <div>
                <div className="text-xs uppercase tracking-wider text-[#A5A9B0]">
                  {room.isPublic ? 'Public Matchmaking Room' : 'Private Room'}
                </div>
                <div className="flex items-center gap-3 mt-1">
                  <span className="font-mono-num text-3xl font-bold tracking-widest text-[#FF6B2C]">
                    {room.code}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="h-8 px-3 rounded bg-[#17191D] hover:bg-[#2F343D] border border-[#3A404A] text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-[#35B779]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="text-sm text-[#A5A9B0] inline-flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#FF6B2C]" />
                  <strong className="font-mono-num text-white">{room.players.length}/8</strong> Drivers
                </span>
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="h-9 px-3.5 rounded bg-[#17191D] hover:bg-[#2F343D] border border-[#3A404A] text-xs font-medium text-[#A5A9B0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Leave</span>
                </button>
              </div>
            </div>

            {/* Participants Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {room.players.map((p) => (
                <div
                  key={p.id}
                  className={`p-3.5 rounded-md border ${
                    p.id === myPlayerId
                      ? 'bg-[#17191D] border-[#FF6B2C]'
                      : 'bg-[#17191D] border-[#2E333B]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-white truncate">
                      {p.username} {p.isHost ? '(Host)' : ''}
                    </span>
                    <span
                      className="w-3 h-3 rounded-xs shrink-0"
                      style={{ backgroundColor: p.color }}
                    />
                  </div>
                  <div className="text-xs text-[#A5A9B0] mt-1">
                    {CAR_MAP[p.carId]?.name}
                  </div>
                  <div className={`text-xs font-semibold mt-2 ${p.ready ? 'text-[#35B779]' : 'text-[#A5A9B0]'}`}>
                    {p.ready ? 'Ready on Grid' : 'Waiting...'}
                  </div>
                </div>
              ))}
            </div>

            {/* Shared Paragraph Preview & Room Controls */}
            <div className="bg-[#17191D] border border-[#2E333B] rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-[#A5A9B0]">
                Synchronized Challenge: <strong className="text-white">{room.challenge.title}</strong> ({room.totalDistanceM}m · {room.totalLaps} laps)
              </div>

              <div className="flex items-center gap-2.5">
                {myPlayer && (
                  <button
                    type="button"
                    onClick={() => onToggleReady(!myPlayer.ready)}
                    className={`h-10 px-4 rounded-md text-sm font-semibold cursor-pointer ${
                      myPlayer.ready
                        ? 'bg-[#35B779] text-[#17191D]'
                        : 'bg-[#24272C] border border-[#3A404A] text-white hover:bg-[#2F343D]'
                    }`}
                  >
                    {myPlayer.ready ? 'Ready' : 'Mark Ready'}
                  </button>
                )}

                {myPlayer?.isHost && (
                  <button
                    type="button"
                    onClick={onStartRace}
                    className="h-10 px-5 rounded-md bg-[#FF6B2C] hover:bg-[#ff7d46] text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Start Synchronized Race</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
