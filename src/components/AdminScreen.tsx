import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Car,
  CheckCircle2,
  FileText,
  Lock,
  Megaphone,
  Plus,
  Shield,
  Trash2,
} from 'lucide-react';
import type {
  AdminConfigState,
  AnnouncementItem,
  CarModelId,
  PlayerReportItem,
  PracticeDifficulty,
  TrackId,
  TypingChallenge,
  UserProfile,
} from '../types/game';
import { CARS } from '../data/cars';
import { TRACKS } from '../data/tracks';
import {
  createFirebaseAnnouncement,
  createFirebaseCustomChallenge,
  deleteFirebaseAnnouncement,
  deleteFirebaseCustomChallenge,
  fetchFirebaseAnnouncements,
  fetchFirebaseCustomChallenges,
  fetchFirebaseReports,
  isFirebaseAdminUser,
  resolveFirebaseReport,
} from '../services/firestoreService';
import { getAuthToken } from '../services/api';

interface AdminScreenProps {
  profile: UserProfile;
  adminConfig: AdminConfigState;
  onUpdateAdminConfig: (next: AdminConfigState) => void;
  onRefreshAnnouncements: () => void;
  onOpenAuth: () => void;
  onBack: () => void;
}

type AdminTab = 'announcements' | 'challenges' | 'catalog' | 'reports';

export const AdminScreen: React.FC<AdminScreenProps> = ({
  profile,
  adminConfig,
  onUpdateAdminConfig,
  onRefreshAnnouncements,
  onOpenAuth,
  onBack,
}) => {
  const [tab, setTab] = useState<AdminTab>('announcements');
  const [passcode, setPasscode] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');

  const [challenges, setChallenges] = useState<TypingChallenge[]>([]);
  const [chTitle, setChTitle] = useState('');
  const [chText, setChText] = useState('');
  const [chDifficulty, setChDifficulty] = useState<PracticeDifficulty>('intermediate');

  const [reports, setReports] = useState<PlayerReportItem[]>([]);

  const isFirebaseAdmin = Boolean(profile.isAdmin && isFirebaseAdminUser());
  const canUseAdmin = isFirebaseAdmin;

  const loadData = async () => {
    const [anns, chals] = await Promise.all([
      fetchFirebaseAnnouncements(true),
      fetchFirebaseCustomChallenges(),
    ]);
    setAnnouncements(anns);
    setChallenges(chals);
    if (isFirebaseAdmin) {
      const reps = await fetchFirebaseReports();
      setReports(reps);
    }
  };

  useEffect(() => {
    loadData();
  }, [isFirebaseAdmin]);

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (!annTitle.trim() || !annMessage.trim()) {
      setErrorMsg('Enter both a title and announcement message.');
      return;
    }
    try {
      await createFirebaseAnnouncement(annTitle, annMessage);
      setAnnTitle('');
      setAnnMessage('');
      setStatusMsg('Live announcement published.');
      await loadData();
      onRefreshAnnouncements();
    } catch {
      setErrorMsg('Unable to publish announcement. Ensure you are signed in with your admin account.');
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    try {
      await deleteFirebaseAnnouncement(id);
      setStatusMsg('Announcement removed.');
      await loadData();
      onRefreshAnnouncements();
    } catch {
      setErrorMsg('Failed to remove announcement.');
    }
  };

  const handleCreateChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (chTitle.trim().length < 3 || chText.trim().length < 40) {
      setErrorMsg('Challenge title (3+ chars) and paragraph text (40+ chars) are required.');
      return;
    }
    try {
      await createFirebaseCustomChallenge({
        title: chTitle,
        text: chText,
        category: 'Practice',
        difficulty: chDifficulty,
      });
      setChTitle('');
      setChText('');
      setStatusMsg('Custom typing challenge published to Practice Mode.');
      await loadData();
    } catch {
      setErrorMsg('Failed to save custom challenge.');
    }
  };

  const handleDeleteChallenge = async (id: string) => {
    try {
      await deleteFirebaseCustomChallenge(id);
      setStatusMsg('Custom challenge deleted.');
      await loadData();
    } catch {
      setErrorMsg('Failed to delete challenge.');
    }
  };

  const persistCatalogConfig = async (nextConfig: AdminConfigState, label: string) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const token = getAuthToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    if (passcode.trim()) {
      headers['x-admin-passcode'] = passcode.trim();
    }
    if (!token && !passcode.trim()) {
      setErrorMsg('Updated locally; sign in as verified admin or enter ADMIN_PASSCODE to save globally.');
      return;
    }
    try {
      const res = await fetch('/api/admin/config', {
        method: 'PUT',
        headers,
        body: JSON.stringify(nextConfig),
      });
      if (!res.ok) {
        setErrorMsg('Updated locally; verified admin session or valid ADMIN_PASSCODE required to persist globally.');
      } else {
        setErrorMsg(null);
        setStatusMsg(`${label} availability saved.`);
      }
    } catch {
      setErrorMsg('Updated locally; server unreachable while persisting catalog config.');
    }
  };

  const handleToggleTrack = async (trackId: TrackId) => {
    const isDisabled = adminConfig.disabledTracks.includes(trackId);
    const nextTracks = isDisabled
      ? adminConfig.disabledTracks.filter((t) => t !== trackId)
      : [...adminConfig.disabledTracks, trackId];
    if (nextTracks.length >= TRACKS.length) {
      setErrorMsg('At least one racing circuit must remain enabled.');
      return;
    }
    const nextConfig: AdminConfigState = { ...adminConfig, disabledTracks: nextTracks };
    onUpdateAdminConfig(nextConfig);
    await persistCatalogConfig(nextConfig, 'Track');
  };

  const handleToggleCar = async (carId: CarModelId) => {
    const isDisabled = adminConfig.disabledCars.includes(carId);
    const nextCars = isDisabled
      ? adminConfig.disabledCars.filter((c) => c !== carId)
      : [...adminConfig.disabledCars, carId];
    if (nextCars.length >= CARS.length) {
      setErrorMsg('At least one vehicle must remain enabled.');
      return;
    }
    const nextConfig: AdminConfigState = { ...adminConfig, disabledCars: nextCars };
    onUpdateAdminConfig(nextConfig);
    await persistCatalogConfig(nextConfig, 'Vehicle');
  };

  const handleResolveReport = async (id: string, status: 'resolved' | 'dismissed') => {
    try {
      await resolveFirebaseReport(id, status);
      setStatusMsg(`Report marked ${status}.`);
      await loadData();
    } catch {
      setErrorMsg('Failed to update report status.');
    }
  };

  return (
    <div className="fixed inset-0 z-20 bg-[#17191D] text-white overflow-y-auto">
      <div className="max-w-5xl mx-auto px-4 md:px-8 py-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4 mb-6">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 px-3 py-2 rounded bg-[#24272C] hover:bg-white/10 border border-white/10 text-xs uppercase tracking-wider font-semibold"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-[#FF6B2C] font-semibold">
                Race Control Operations
              </div>
              <h1 className="font-display text-3xl font-bold uppercase tracking-wide flex items-center gap-2">
                <Shield className="w-6 h-6 text-[#FF6B2C]" />
                Admin Console
              </h1>
            </div>
          </div>

          <div className="text-xs font-mono px-3 py-1.5 rounded bg-[#24272C] border border-white/10">
            {canUseAdmin ? (
              <span className="text-[#35B779]">Verified Admin · {profile.email}</span>
            ) : (
              <span className="text-[#A5A9B0]">Restricted Access</span>
            )}
          </div>
        </div>

        {!canUseAdmin ? (
          <div className="bg-[#24272C] border border-white/10 rounded p-8 max-w-xl mx-auto text-center">
            <Lock className="w-10 h-10 text-[#FF6B2C] mx-auto mb-3" />
            <h2 className="font-display text-2xl font-bold uppercase tracking-wide mb-2">
              Admin Authentication Required
            </h2>
            <p className="text-sm text-[#A5A9B0] mb-6 leading-relaxed">
              Sign in with the verified Race Control Google administrator account to publish announcements, manage typing challenges, review player reports, and configure circuits.
            </p>
            <button
              onClick={onOpenAuth}
              className="px-6 py-3 rounded bg-[#FF6B2C] hover:bg-[#ff7d47] text-white font-display text-lg uppercase tracking-wider font-bold"
            >
              Sign In with Admin Account
            </button>
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="flex flex-wrap gap-2 mb-6">
              {(
                [
                  { id: 'announcements', label: 'Announcements', icon: Megaphone },
                  { id: 'challenges', label: 'Custom Challenges', icon: FileText },
                  { id: 'catalog', label: 'Tracks & Cars', icon: Car },
                  { id: 'reports', label: `Reports (${reports.filter((r) => r.status === 'open').length})`, icon: AlertTriangle },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => {
                    setTab(id);
                    setErrorMsg(null);
                    setStatusMsg(null);
                  }}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded text-xs uppercase tracking-wider font-semibold border transition-colors ${
                    tab === id
                      ? 'bg-[#FF6B2C] border-[#FF6B2C] text-white'
                      : 'bg-[#24272C] border-white/10 text-[#A5A9B0] hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </button>
              ))}
            </div>

            {statusMsg && (
              <div className="mb-4 px-4 py-2.5 rounded bg-[#35B779]/15 border border-[#35B779]/40 text-xs text-[#35B779] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                {statusMsg}
              </div>
            )}
            {errorMsg && (
              <div className="mb-4 px-4 py-2.5 rounded bg-red-500/15 border border-red-500/40 text-xs text-red-300">
                {errorMsg}
              </div>
            )}

            {tab === 'announcements' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <form
                  onSubmit={handleCreateAnnouncement}
                  className="bg-[#24272C] border border-white/10 rounded p-5 space-y-4"
                >
                  <h2 className="font-display text-xl font-bold uppercase tracking-wide">
                    Publish Live Banner
                  </h2>
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-[#A5A9B0] mb-1">
                      Title
                    </label>
                    <input
                      value={annTitle}
                      onChange={(e) => setAnnTitle(e.target.value)}
                      maxLength={80}
                      placeholder="Weekend Speedring Tournament"
                      className="w-full px-3 py-2 rounded bg-[#17191D] border border-white/15 text-sm text-white focus:outline-none focus:border-[#FF6B2C]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-[#A5A9B0] mb-1">
                      Message
                    </label>
                    <textarea
                      value={annMessage}
                      onChange={(e) => setAnnMessage(e.target.value)}
                      maxLength={240}
                      rows={3}
                      placeholder="Clear today's featured daily circuit to unlock the Gold Telemetry decal."
                      className="w-full px-3 py-2 rounded bg-[#17191D] border border-white/15 text-sm text-white focus:outline-none focus:border-[#FF6B2C]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded bg-[#FF6B2C] hover:bg-[#ff7d47] text-white text-xs uppercase tracking-wider font-bold flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    Publish Announcement
                  </button>
                </form>

                <div className="bg-[#24272C] border border-white/10 rounded p-5">
                  <h2 className="font-display text-xl font-bold uppercase tracking-wide mb-4">
                    Active Announcements ({announcements.length})
                  </h2>
                  {announcements.length === 0 ? (
                    <p className="text-xs text-[#A5A9B0]">No active announcements published.</p>
                  ) : (
                    <div className="space-y-3">
                      {announcements.map((a) => (
                        <div
                          key={a.id}
                          className="bg-[#17191D] border border-white/10 rounded p-3.5 flex items-start justify-between gap-3"
                        >
                          <div>
                            <div className="text-sm font-semibold text-white">{a.title}</div>
                            <p className="text-xs text-[#A5A9B0] mt-1">{a.message}</p>
                          </div>
                          <button
                            onClick={() => handleDeleteAnnouncement(a.id)}
                            className="p-1.5 rounded hover:bg-red-500/20 text-[#A5A9B0] hover:text-red-300"
                            title="Delete announcement"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'challenges' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <form
                  onSubmit={handleCreateChallenge}
                  className="bg-[#24272C] border border-white/10 rounded p-5 space-y-4"
                >
                  <h2 className="font-display text-xl font-bold uppercase tracking-wide">
                    Add Custom Typing Challenge
                  </h2>
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-[#A5A9B0] mb-1">
                      Title
                    </label>
                    <input
                      value={chTitle}
                      onChange={(e) => setChTitle(e.target.value)}
                      maxLength={100}
                      placeholder="Harbor Chicane Precision"
                      className="w-full px-3 py-2 rounded bg-[#17191D] border border-white/15 text-sm text-white focus:outline-none focus:border-[#FF6B2C]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-[#A5A9B0] mb-1">
                      Difficulty
                    </label>
                    <select
                      value={chDifficulty}
                      onChange={(e) => setChDifficulty(e.target.value as PracticeDifficulty)}
                      className="w-full px-3 py-2 rounded bg-[#17191D] border border-white/15 text-sm text-white focus:outline-none focus:border-[#FF6B2C]"
                    >
                      <option value="beginner">Beginner</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-[#A5A9B0] mb-1">
                      Paragraph Text (40–480 chars)
                    </label>
                    <textarea
                      value={chText}
                      onChange={(e) => setChText(e.target.value)}
                      maxLength={480}
                      rows={4}
                      placeholder="Enter clean motorsport or news typing copy..."
                      className="w-full px-3 py-2 rounded bg-[#17191D] border border-white/15 text-sm font-mono text-white focus:outline-none focus:border-[#FF6B2C]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded bg-[#FF6B2C] hover:bg-[#ff7d47] text-white text-xs uppercase tracking-wider font-bold flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    Save Challenge
                  </button>
                </form>

                <div className="bg-[#24272C] border border-white/10 rounded p-5">
                  <h2 className="font-display text-xl font-bold uppercase tracking-wide mb-4">
                    Published Custom Challenges ({challenges.length})
                  </h2>
                  {challenges.length === 0 ? (
                    <p className="text-xs text-[#A5A9B0]">No custom admin challenges created yet.</p>
                  ) : (
                    <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                      {challenges.map((c) => (
                        <div
                          key={c.id}
                          className="bg-[#17191D] border border-white/10 rounded p-3.5 flex items-start justify-between gap-3"
                        >
                          <div>
                            <div className="text-sm font-semibold text-white">
                              {c.title}{' '}
                              <span className="text-[10px] font-mono uppercase text-[#FF6B2C] ml-1">
                                {c.difficulty}
                              </span>
                            </div>
                            <p className="text-xs font-mono text-[#A5A9B0] mt-1 line-clamp-2">{c.text}</p>
                          </div>
                          <button
                            onClick={() => handleDeleteChallenge(c.id)}
                            className="p-1.5 rounded hover:bg-red-500/20 text-[#A5A9B0] hover:text-red-300"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'catalog' && (
              <div className="space-y-6">
                <div className="bg-[#24272C] border border-white/10 rounded p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-[#A5A9B0]">
                    Optional server passcode for persisting catalog toggles to Express:
                  </div>
                  <input
                    type="password"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="ADMIN_PASSCODE (optional)"
                    className="px-3 py-1.5 rounded bg-[#17191D] border border-white/15 text-xs text-white focus:outline-none focus:border-[#FF6B2C]"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-[#24272C] border border-white/10 rounded p-5">
                    <h2 className="font-display text-xl font-bold uppercase tracking-wide mb-4">
                      Circuit Availability
                    </h2>
                    <div className="space-y-2.5">
                      {TRACKS.map((track) => {
                        const enabled = !adminConfig.disabledTracks.includes(track.id);
                        return (
                          <div
                            key={track.id}
                            className="bg-[#17191D] border border-white/10 rounded p-3.5 flex items-center justify-between"
                          >
                            <div>
                              <div className="text-sm font-semibold text-white">{track.name}</div>
                              <div className="text-xs text-[#A5A9B0]">{track.location}</div>
                            </div>
                            <button
                              onClick={() => handleToggleTrack(track.id)}
                              className={`px-3 py-1.5 rounded text-xs font-mono uppercase font-bold ${
                                enabled
                                  ? 'bg-[#35B779]/20 text-[#35B779] border border-[#35B779]/40'
                                  : 'bg-white/5 text-[#A5A9B0] border border-white/10'
                              }`}
                            >
                              {enabled ? 'Enabled' : 'Disabled'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="bg-[#24272C] border border-white/10 rounded p-5">
                    <h2 className="font-display text-xl font-bold uppercase tracking-wide mb-4">
                      Vehicle Availability
                    </h2>
                    <div className="space-y-2.5">
                      {CARS.map((car) => {
                        const enabled = !adminConfig.disabledCars.includes(car.id);
                        return (
                          <div
                            key={car.id}
                            className="bg-[#17191D] border border-white/10 rounded p-3.5 flex items-center justify-between"
                          >
                            <div>
                              <div className="text-sm font-semibold text-white">{car.name}</div>
                              <div className="text-xs text-[#A5A9B0]">{car.category}</div>
                            </div>
                            <button
                              onClick={() => handleToggleCar(car.id)}
                              className={`px-3 py-1.5 rounded text-xs font-mono uppercase font-bold ${
                                enabled
                                  ? 'bg-[#35B779]/20 text-[#35B779] border border-[#35B779]/40'
                                  : 'bg-white/5 text-[#A5A9B0] border border-white/10'
                              }`}
                            >
                              {enabled ? 'Enabled' : 'Disabled'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'reports' && (
              <div className="bg-[#24272C] border border-white/10 rounded p-5">
                <h2 className="font-display text-xl font-bold uppercase tracking-wide mb-4">
                  Reported Users & Moderation Queue
                </h2>
                {reports.length === 0 ? (
                  <p className="text-xs text-[#A5A9B0]">No player reports in queue.</p>
                ) : (
                  <div className="space-y-3">
                    {reports.map((rep) => (
                      <div
                        key={rep.id}
                        className="bg-[#17191D] border border-white/10 rounded p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-sm font-semibold text-white">
                            Driver: <span className="text-[#FF6B2C]">{rep.targetUsername}</span>
                            <span className="ml-2 text-[11px] font-mono uppercase text-[#A5A9B0]">
                              [{rep.status}]
                            </span>
                          </div>
                          <p className="text-xs text-[#A5A9B0] mt-1">{rep.reason}</p>
                        </div>
                        {rep.status === 'open' && (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleResolveReport(rep.id, 'resolved')}
                              className="px-3 py-1.5 rounded bg-[#35B779] text-white text-xs font-semibold"
                            >
                              Resolve
                            </button>
                            <button
                              onClick={() => handleResolveReport(rep.id, 'dismissed')}
                              className="px-3 py-1.5 rounded bg-white/10 text-white text-xs font-semibold"
                            >
                              Dismiss
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
