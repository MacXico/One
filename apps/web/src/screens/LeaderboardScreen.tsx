import { useEffect, useRef, useState } from 'react';
import { Download, RefreshCw, Trash2, Upload, WifiOff } from 'lucide-react';
import type { LeaderboardEntry } from '@pitchcraft/engine';
import { useProfileStore } from '../store/profileStore';
import { useMatchStore } from '../store/matchStore';
import { DIVISION_META } from '../lib/formatters';
import { AppHeader } from '../components/AppHeader';
import { BottomNav } from '../components/BottomNav';

export function LeaderboardScreen() {
  const profile = useProfileStore((s) => s.profile);
  const setDisplayName = useProfileStore((s) => s.setDisplayName);
  const exportBackupJson = useProfileStore((s) => s.exportBackupJson);
  const importBackupJson = useProfileStore((s) => s.importBackupJson);
  const resetProfile = useProfileStore((s) => s.resetProfile);
  const setScreen = useMatchStore((s) => s.setScreen);
  const showToast = useMatchStore((s) => s.showToast);

  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [offlineMode, setOfflineMode] = useState<boolean>(false);
  const [nameInput, setNameInput] = useState<string>(profile.displayName);
  const [importText, setImportText] = useState<string>('');
  const [showImportBox, setShowImportBox] = useState<boolean>(false);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadLeaderboard = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/leaderboard?limit=50');
      if (!res.ok) throw new Error('Server offline');
      const data = (await res.json()) as { entries?: LeaderboardEntry[] };
      setEntries(Array.isArray(data.entries) ? data.entries : []);
      setOfflineMode(false);
    } catch {
      setOfflineMode(true);
      setEntries([
        {
          rank: 1,
          playerId: profile.playerId,
          displayName: profile.displayName,
          elo: profile.elo,
          trophies: profile.trophies,
          wins: profile.totalWins,
          losses: profile.totalLosses,
          winRatePct:
            profile.totalMatches > 0
              ? Math.round((profile.totalWins / profile.totalMatches) * 100)
              : 0,
          division: profile.division,
          updatedAtIso: profile.updatedAtIso,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLeaderboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveName = async () => {
    await setDisplayName(nameInput);
    showToast('Display name saved.', 'SUCCESS');
  };

  const handleExport = async () => {
    const json = await exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pitchcraft-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON downloaded.', 'SUCCESS');
  };

  const handleImportSubmit = async (jsonStr: string) => {
    try {
      await importBackupJson(jsonStr);
      setImportText('');
      setShowImportBox(false);
      showToast('Profile backup restored from JSON!', 'SUCCESS');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invalid backup JSON.', 'ERROR');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    await handleImportSubmit(text);
    e.target.value = '';
  };

  const divMeta = DIVISION_META[profile.division];

  return (
    <div className="flex flex-col h-full bg-broadcast-900">
      <AppHeader
        title="RANKINGS & BACKUP"
        onBack={() => setScreen('HOME')}
        rightSlot={
          <button
            type="button"
            onClick={() => void loadLeaderboard()}
            aria-label="Refresh Leaderboard"
            className="btn-detent flex h-8 w-8 items-center justify-center rounded-control text-chalk-muted hover:bg-broadcast-800 hover:text-chalk"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        }
      />

      <main className="flex-1 overflow-y-auto px-3 py-3 space-y-3 scrollbar-thin">
        {/* Player Profile Card */}
        <section className="rounded-panel bg-broadcast-950 border border-broadcast-700 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span
                className="rounded-chip px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-broadcast-950"
                style={{ backgroundColor: divMeta.color }}
              >
                {divMeta.label} DIV
              </span>
              <p className="font-mono text-[10px] text-chalk-muted mt-1 tabular-nums">
                ELO {profile.elo} · {profile.totalWins}W-{profile.totalLosses}L-{profile.totalTies}T ·{' '}
                BEST STREAK {profile.bestWinStreak}
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono text-[9px] text-chalk-dim uppercase">TROPHIES</p>
              <p className="font-display font-extrabold text-[24px] leading-none text-willow-gold tabular-nums">
                {profile.trophies.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={nameInput}
              maxLength={24}
              data-testid="profile-name-input"
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Display Name"
              className="flex-1 h-9 px-2.5 rounded-control bg-broadcast-900 border border-broadcast-600 text-[12px] text-chalk focus:outline-none focus:border-willow-gold"
            />
            <button
              type="button"
              data-testid="profile-name-save-btn"
              onClick={() => void handleSaveName()}
              className="btn-detent btn-slate h-9 px-3 rounded-control font-mono text-[10px] font-bold uppercase"
            >
              SAVE
            </button>
          </div>
        </section>

        {/* Leaderboard Table */}
        <section className="rounded-panel bg-broadcast-950 border border-broadcast-700 overflow-hidden">
          <div className="px-3 py-2 bg-broadcast-800/60 border-b border-border-subtle flex items-center justify-between">
            <h2 className="font-display font-bold text-[15px] tracking-[0.06em] uppercase text-chalk">
              GLOBAL ELO LADDER
            </h2>
            {offlineMode && (
              <span className="flex items-center gap-1 font-mono text-[9px] font-bold text-floodlight uppercase">
                <WifiOff className="h-3 w-3" /> OFFLINE
              </span>
            )}
          </div>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-subtle font-mono text-[9px] text-chalk-dim uppercase">
                <th className="py-1.5 pl-3 w-8">#</th>
                <th className="py-1.5">PLAYER</th>
                <th className="py-1.5 text-center">DIV</th>
                <th className="py-1.5 text-right">W-L</th>
                <th className="py-1.5 pr-3 text-right">ELO</th>
              </tr>
            </thead>
            <tbody>
              {entries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center font-mono text-[11px] text-chalk-dim">
                    No ranked matches recorded yet.
                  </td>
                </tr>
              ) : (
                entries.map((entry) => {
                  const isSelf = entry.playerId === profile.playerId;
                  const entryDiv = DIVISION_META[entry.division] ?? DIVISION_META.ROOKIE;
                  return (
                    <tr
                      key={entry.playerId}
                      className={`border-b border-white/5 last:border-b-0 ${
                        isSelf ? 'bg-willow-gold-muted/40' : ''
                      }`}
                    >
                      <td className="py-2 pl-3 font-mono text-[11px] font-bold text-chalk-muted tabular-nums">
                        {entry.rank}
                      </td>
                      <td className="py-2 pr-2 font-sans text-[12px] font-semibold text-chalk truncate max-w-[130px]">
                        {entry.displayName} {isSelf ? '(YOU)' : ''}
                      </td>
                      <td className="py-2 text-center">
                        <span
                          className="rounded-chip px-1.5 py-0.5 font-mono text-[8px] font-bold text-broadcast-950 uppercase"
                          style={{ backgroundColor: entryDiv.color }}
                        >
                          {entryDiv.label.slice(0, 3)}
                        </span>
                      </td>
                      <td className="py-2 text-right font-mono text-[10px] text-chalk-secondary tabular-nums">
                        {entry.wins}-{entry.losses}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono text-[12px] font-bold text-willow-gold tabular-nums">
                        {entry.elo}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </section>

        {/* JSON Backup Export / Import */}
        <section className="rounded-panel bg-broadcast-950 border border-broadcast-700 p-3 space-y-2.5">
          <div>
            <h2 className="font-display font-bold text-[15px] tracking-[0.06em] uppercase text-chalk">
              INDEXEDDB BACKUP & RESTORE
            </h2>
            <p className="font-mono text-[9px] text-chalk-dim uppercase">
              Zero cloud lock-in · Export squad, bats, fields & match history
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="backup-export-btn"
              onClick={() => void handleExport()}
              className="btn-detent btn-slate h-10 rounded-control font-mono text-[10px] font-bold uppercase flex items-center justify-center gap-1.5"
            >
              <Download className="h-3.5 w-3.5 text-willow-gold" />
              EXPORT JSON
            </button>
            <button
              type="button"
              data-testid="backup-import-btn"
              onClick={() => setShowImportBox((v) => !v)}
              className="btn-detent btn-slate h-10 rounded-control font-mono text-[10px] font-bold uppercase flex items-center justify-center gap-1.5"
            >
              <Upload className="h-3.5 w-3.5 text-hawkeye-cyan" />
              IMPORT JSON
            </button>
          </div>

          {showImportBox && (
            <div className="space-y-2 pt-1">
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleFileChange(e)}
                className="block w-full text-[11px] text-chalk-muted file:mr-2 file:rounded-chip file:border-0 file:bg-broadcast-800 file:px-2.5 file:py-1 file:text-[10px] file:font-mono file:text-chalk"
              />
              <textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                rows={3}
                placeholder="Or paste exported PitchCraft JSON here…"
                className="w-full rounded-control bg-broadcast-900 border border-broadcast-600 p-2 font-mono text-[10px] text-chalk focus:outline-none focus:border-hawkeye-cyan"
              />
              <button
                type="button"
                disabled={!importText.trim()}
                onClick={() => void handleImportSubmit(importText)}
                className="btn-detent btn-gold w-full h-9 rounded-control font-mono text-[10px] font-bold uppercase"
              >
                VALIDATE & RESTORE BACKUP
              </button>
            </div>
          )}

          <div className="pt-1 border-t border-border-subtle">
            {!confirmReset ? (
              <button
                type="button"
                data-testid="profile-reset-btn"
                onClick={() => setConfirmReset(true)}
                className="w-full h-8 rounded-chip font-mono text-[9px] font-semibold uppercase text-out-scarlet-text hover:bg-broadcast-800 flex items-center justify-center gap-1"
              >
                <Trash2 className="h-3 w-3" />
                RESET LOCAL PROFILE
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="btn-detent btn-slate flex-1 h-9 rounded-control font-mono text-[10px] uppercase"
                >
                  CANCEL
                </button>
                <button
                  type="button"
                  data-testid="profile-reset-confirm-btn"
                  onClick={() => {
                    void resetProfile();
                    setConfirmReset(false);
                    showToast('Profile reset to starter XI.', 'INFO');
                  }}
                  className="btn-detent btn-danger flex-1 h-9 rounded-control font-mono text-[10px] font-bold uppercase"
                >
                  CONFIRM RESET
                </button>
              </div>
            )}
          </div>
        </section>
      </main>

      <BottomNav />
    </div>
  );
}
