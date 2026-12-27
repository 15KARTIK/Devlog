import React, {useRef, useState} from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileDown,
  FolderClosed,
  FolderOpen,
  FolderSync,
  GitMerge,
  Lock,
  Share2,
  ShieldCheck,
  Smartphone,
  Trash2,
  Unlink,
  Upload,
} from 'lucide-react';
import {useDiary} from '../context/DiaryContext';
import type {DiaryData} from '../types';
import {getTodayKey} from '../utils/dateUtils';
import {getActiveDatesForExport} from '../utils/markdown';
import {
  createPasswordRecord,
  verifyPasswordRecord,
} from '../utils/password';
import {
  decodeCompactSyncCode,
  encodeCompactSyncCode,
} from '../utils/syncMerge';
import {ClearDataModal} from './ClearDataModal';
import {ConfirmModal} from './ConfirmModal';

export const ExportBackupView: React.FC = () => {
  const {
    data,
    folderSupported,
    folderHandle,
    folderNeedsReconnect,
    storedFolderName,
    isSyncingFolder,
    connectLocalFolder,
    reconnectStoredFolder,
    disconnectLocalFolder,
    syncNowToFolder,
    exportDayMarkdown,
    exportFullMarkdown,
    exportJsonBackup,
    importJsonBackup,
    mergeIncomingData,
    exportIcsFile,
    importIcsText,
    updatePreferences,
    clearAllData,
    pushToast,
  } = useDiary();

  const today = getTodayKey();
  const activeDatesCount = getActiveDatesForExport(data).length;
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const mergeFileInputRef = useRef<HTMLInputElement>(null);
  const icsInputRef = useRef<HTMLInputElement>(null);

  const [pendingJson, setPendingJson] = useState<string | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [syncCodeOut, setSyncCodeOut] = useState('');
  const [syncCodeIn, setSyncCodeIn] = useState('');
  const [syncBusy, setSyncBusy] = useState(false);
  const [showMoreExports, setShowMoreExports] = useState(false);

  // Reset Protection Password State
  const hasResetPassword = Boolean(
    data.preferences.clearPasswordHash && data.preferences.clearPasswordSalt,
  );
  const [showPwForm, setShowPwForm] = useState(false);
  const [pwCurrent, setPwCurrent] = useState('');
  const [pwNew, setPwNew] = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  // Access lock gate for opening Folder & Export when a password is set
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [gatePassword, setGatePassword] = useState('');
  const [gateShowPw, setGateShowPw] = useState(false);
  const [gateError, setGateError] = useState('');
  const [gateBusy, setGateBusy] = useState(false);

  const handleUnlockFolderSection = async (e: React.FormEvent) => {
    e.preventDefault();
    setGateError('');
    setGateBusy(true);
    try {
      const ok = await verifyPasswordRecord(
        gatePassword,
        data.preferences.clearPasswordSalt,
        data.preferences.clearPasswordHash,
      );
      if (!ok) {
        setGateError('Incorrect password. Please try again.');
        return;
      }
      setIsUnlocked(true);
      setGatePassword('');
    } finally {
      setGateBusy(false);
    }
  };

  const resetPwInputs = () => {
    setPwCurrent('');
    setPwNew('');
    setPwConfirm('');
    setPwError('');
  };

  const handleSaveResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');

    if (pwNew.length < 4) {
      setPwError('Password must be at least 4 characters.');
      return;
    }
    if (pwNew !== pwConfirm) {
      setPwError('New password and confirmation do not match.');
      return;
    }

    setPwBusy(true);
    try {
      if (hasResetPassword) {
        const ok = await verifyPasswordRecord(
          pwCurrent,
          data.preferences.clearPasswordSalt,
          data.preferences.clearPasswordHash,
        );
        if (!ok) {
          setPwError('Current password is incorrect.');
          return;
        }
      }
      const {hash, salt} = await createPasswordRecord(pwNew);
      updatePreferences({
        clearPasswordHash: hash,
        clearPasswordSalt: salt,
      });
      resetPwInputs();
      setShowPwForm(false);
      setIsUnlocked(true);
      pushToast(
        hasResetPassword
          ? 'Updated reset protection password'
          : 'Reset protection password enabled',
        'success',
      );
    } finally {
      setPwBusy(false);
    }
  };

  const handleRemoveResetPassword = async () => {
    setPwError('');
    if (!pwCurrent.trim()) {
      setPwError('Enter your current password to remove it.');
      return;
    }
    setPwBusy(true);
    try {
      const ok = await verifyPasswordRecord(
        pwCurrent,
        data.preferences.clearPasswordSalt,
        data.preferences.clearPasswordHash,
      );
      if (!ok) {
        setPwError('Current password is incorrect.');
        return;
      }
      updatePreferences({
        clearPasswordHash: undefined,
        clearPasswordSalt: undefined,
      });
      resetPwInputs();
      setShowPwForm(false);
      pushToast('Removed reset protection password', 'default');
    } finally {
      setPwBusy(false);
    }
  };

  const handleGenerateAndCopySyncCode = async () => {
    try {
      setSyncBusy(true);
      const code = await encodeCompactSyncCode(data);
      setSyncCodeOut(code);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        const kb = (code.length / 1024).toFixed(1);
        pushToast(`Copied compact sync code (${kb} KB)`, 'success');
      } else {
        pushToast('Generated sync code below — copy it manually', 'default');
      }
    } catch {
      pushToast('Could not generate sync code.', 'error');
    } finally {
      setSyncBusy(false);
    }
  };

  const canShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleShareSyncCode = async () => {
    try {
      setSyncBusy(true);
      const code = syncCodeOut || (await encodeCompactSyncCode(data));
      setSyncCodeOut(code);
      await navigator.share({
        title: `DevLog Sync (${today})`,
        text: code,
      });
      pushToast('Shared sync code', 'success');
    } catch (err) {
      const e = err as {name?: string};
      if (e?.name === 'AbortError') return;
      pushToast('Share canceled or unavailable — use Copy Sync Code instead.', 'error');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleMergeSyncCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!syncCodeIn.trim()) return;
    try {
      setSyncBusy(true);
      const decoded = await decodeCompactSyncCode(syncCodeIn);
      mergeIncomingData(decoded);
      setSyncCodeIn('');
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Invalid sync code.',
        'error',
      );
    } finally {
      setSyncBusy(false);
    }
  };

  const handleMergeJsonFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<DiaryData>;
      mergeIncomingData(parsed);
    } catch {
      pushToast('Invalid JSON sync file.', 'error');
    }
    e.target.value = '';
  };

  const handlePickJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setPendingJson(text);
    e.target.value = '';
  };

  const handlePickIcs = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    importIcsText(text);
    e.target.value = '';
  };

  if (hasResetPassword && !isUnlocked) {
    return (
      <div className="mx-auto flex min-h-[65dvh] w-full max-w-md items-center justify-center px-4 py-12">
        <form
          onSubmit={handleUnlockFolderSection}
          className="w-full rounded-lg border border-line bg-surface p-6"
        >
          <div className="flex items-center gap-2.5">
            <Lock className="h-5 w-5 text-amber" />
            <h1 className="text-lg font-semibold text-ink">
              Folder & Export Locked
            </h1>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Enter your password to open folder settings, sync tools, exports,
            and reset options.
          </p>

          <div className="mt-4">
            <label
              htmlFor="folder-gate-password"
              className="mb-1.5 block text-xs text-muted"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="folder-gate-password"
                type={gateShowPw ? 'text' : 'password'}
                value={gatePassword}
                onChange={(e) => {
                  setGatePassword(e.target.value);
                  setGateError('');
                }}
                placeholder="Enter password"
                autoComplete="off"
                autoFocus
                className="w-full rounded-md border border-line bg-canvas px-3 py-2 pr-10 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setGateShowPw((v) => !v)}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted hover:text-ink"
                aria-label={gateShowPw ? 'Hide password' : 'Show password'}
              >
                {gateShowPw ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {gateError && (
              <p className="mt-1.5 text-xs text-danger">{gateError}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={!gatePassword.trim() || gateBusy}
            className="mt-4 w-full rounded-md bg-accent py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-40"
          >
            {gateBusy ? 'Checking...' : 'Unlock'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-6 lg:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Folder & Export
          </h1>
          <p className="mt-1 text-sm text-muted">
            Keep your diary strictly offline inside a single folder on your
            laptop, export Markdown for GitHub, or sync calendar events via `.ics`.
          </p>
        </div>

        {hasResetPassword && (
          <button
            type="button"
            onClick={() => setIsUnlocked(false)}
            className="flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-surface-hover hover:text-ink whitespace-nowrap shrink-0"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>Lock</span>
          </button>
        )}
      </div>

      {/* Single Local Folder Storage */}
      <section className="rounded-lg border border-line bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              {folderHandle ? (
                <FolderOpen className="h-5 w-5 text-heat-3" />
              ) : (
                <FolderClosed className="h-5 w-5 text-muted" />
              )}
              <h2 className="text-base font-semibold text-ink">
                {folderHandle
                  ? `Connected folder: ${folderHandle.name}`
                  : folderNeedsReconnect
                    ? `Previous folder: ${storedFolderName || 'Local Folder'}`
                    : 'Local Diary Folder'}
              </h2>
            </div>
            <p className="mt-1.5 text-sm text-muted">
              Choose one folder on your computer’s File Explorer. DevLog saves
              your structured state, daily Markdown logs, calendar `.ics`, and a
              GitHub-ready `README.md` directly inside it.
            </p>
            {data.preferences.lastSavedAt && (
              <p className="mt-2 font-mono text-xs text-faint">
                Last folder sync:{' '}
                {new Date(data.preferences.lastSavedAt).toLocaleString()}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {folderHandle ? (
              <>
                <button
                  type="button"
                  onClick={syncNowToFolder}
                  disabled={isSyncingFolder}
                  className="flex items-center gap-1.5 rounded-md bg-accent px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-50 whitespace-nowrap"
                >
                  <FolderSync className="h-3.5 w-3.5" />
                  <span>{isSyncingFolder ? 'Saving...' : 'Save All Now'}</span>
                </button>
                <button
                  type="button"
                  onClick={connectLocalFolder}
                  className="rounded-md border border-line bg-canvas px-3 py-2 text-xs font-medium text-ink hover:bg-surface-hover whitespace-nowrap"
                >
                  Change Folder
                </button>
                <button
                  type="button"
                  onClick={disconnectLocalFolder}
                  className="flex items-center gap-1 rounded-md border border-line bg-canvas px-3 py-2 text-xs font-medium text-muted hover:text-danger whitespace-nowrap"
                  aria-label="Disconnect folder"
                >
                  <Unlink className="h-3.5 w-3.5" />
                  <span>Unlink</span>
                </button>
              </>
            ) : folderNeedsReconnect ? (
              <>
                <button
                  type="button"
                  onClick={reconnectStoredFolder}
                  className="rounded-md bg-accent px-3.5 py-2 text-xs font-medium text-white hover:bg-accent-hover whitespace-nowrap"
                >
                  Reconnect Folder
                </button>
                <button
                  type="button"
                  onClick={connectLocalFolder}
                  className="rounded-md border border-line bg-canvas px-3 py-2 text-xs font-medium text-ink hover:bg-surface-hover whitespace-nowrap"
                >
                  Pick Different
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={connectLocalFolder}
                className="flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span>Choose Local Folder</span>
              </button>
            )}
          </div>
        </div>

        {/* Saved Layout Preview */}
        <div className="mt-4 rounded-md border border-line bg-canvas p-3.5 font-mono text-xs text-muted">
          <div className="text-ink">
            {folderHandle?.name || storedFolderName || 'MyDevLog'}/
          </div>
          <div className="mt-1 space-y-0.5 pl-4">
            <div>
              diary-data.json{' '}
              <span className="text-faint">— full structured backup</span>
            </div>
            <div>
              daily-logs/YYYY-MM-DD.md{' '}
              <span className="text-faint">
                — {activeDatesCount} day log{activeDatesCount === 1 ? '' : 's'}
              </span>
            </div>
            <div>
              calendar.ics{' '}
              <span className="text-faint">
                — {data.calendarEvents.length} event
                {data.calendarEvents.length === 1 ? '' : 's'} + focus sessions
              </span>
            </div>
            <div>
              README.md{' '}
              <span className="text-faint">— GitHub folder overview</span>
            </div>
          </div>
        </div>

        {!folderSupported && (
          <p className="mt-3 text-xs text-amber">
            Direct folder linking is available in Chromium browsers (Chrome,
            Edge, Brave). Your data still saves automatically offline in this
            browser and can be exported below anytime.
          </p>
        )}
      </section>

      {/* Low-Data Phone & Laptop Smart Merge Sync (No Cloud Account Required) */}
      <section className="rounded-lg border border-line bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-accent" />
              <h2 className="text-base font-semibold text-ink">
                Phone & Laptop Sync (No Cloud Account)
              </h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Keep both devices in sync using tiny compressed sync codes (only a
              few KB) or smart-merged `.json` files — combines new tasks, focus
              sessions, notes, and events from both devices without overwriting
              either side.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleGenerateAndCopySyncCode}
              disabled={syncBusy}
              className="flex items-center gap-1.5 rounded-md bg-accent px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-50 whitespace-nowrap"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy Sync Code</span>
            </button>
            {canShare && (
              <button
                type="button"
                onClick={handleShareSyncCode}
                disabled={syncBusy}
                className="flex items-center gap-1.5 rounded-md border border-line bg-canvas px-3 py-2 text-xs font-medium text-ink hover:bg-surface-hover disabled:opacity-50 whitespace-nowrap"
              >
                <Share2 className="h-3.5 w-3.5 text-muted" />
                <span>Share</span>
              </button>
            )}
            <input
              ref={mergeFileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleMergeJsonFile}
            />
            <button
              type="button"
              onClick={() => mergeFileInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-md border border-line bg-canvas px-3 py-2 text-xs font-medium text-ink hover:bg-surface-hover whitespace-nowrap"
            >
              <GitMerge className="h-3.5 w-3.5 text-heat-3" />
              <span>Merge .json File</span>
            </button>
          </div>
        </div>

        {syncCodeOut && (
          <div className="mt-3">
            <div className="mb-1 flex items-center justify-between text-[11px] text-muted">
              <span>Generated code (send to your phone via Saved Messages / Notes)</span>
              <span className="font-mono tabular-nums">
                {(syncCodeOut.length / 1024).toFixed(1)} KB
              </span>
            </div>
            <textarea
              readOnly
              rows={2}
              value={syncCodeOut}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full rounded-md border border-line bg-canvas p-2 font-mono text-[11px] text-muted focus:outline-none"
            />
          </div>
        )}

        <form onSubmit={handleMergeSyncCode} className="mt-3 flex flex-wrap gap-2">
          <input
            type="text"
            value={syncCodeIn}
            onChange={(e) => setSyncCodeIn(e.target.value)}
            placeholder="Paste sync code from your other device (DEVLOG1:...) to merge..."
            className="min-w-[220px] flex-1 rounded-md border border-line bg-canvas px-3 py-2 font-mono text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            disabled={!syncCodeIn.trim() || syncBusy}
            className="flex items-center gap-1.5 rounded-md border border-line bg-canvas px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:bg-surface-hover disabled:opacity-40 whitespace-nowrap"
          >
            <GitMerge className="h-3.5 w-3.5 text-heat-3" />
            <span>Merge Code</span>
          </button>
        </form>
        <p className="mt-2.5 text-[11px] text-faint">
          Tip: For completely automatic local Wi-Fi sync with zero internet,
          point your linked laptop folder to Syncthing, Google Drive, or
          OneDrive.
        </p>

        {/* Compact Setup Checklist */}
        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-line pt-4 sm:grid-cols-2">
          <div>
            <h3 className="text-xs font-semibold text-ink">Laptop Setup</h3>
            <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-xs text-muted">
              <li>Open DevLog in Chrome, Edge, or Brave.</li>
              <li>Create one folder in File Explorer (e.g., <span className="font-mono text-ink">MyDevLog</span>).</li>
              <li>Click <strong className="text-ink">Choose Local Folder</strong> above and select it.</li>
              <li>Every change saves JSON, daily `.md` logs, and `.ics` there.</li>
            </ol>
          </div>
          <div>
            <h3 className="text-xs font-semibold text-ink">Phone Setup & Sync</h3>
            <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-xs text-muted">
              <li>Open the app URL once on your phone and install to home screen.</li>
              <li>Use <strong className="text-ink">Copy / Share Sync Code</strong> to send a tiny backup between devices.</li>
              <li>Paste it in <strong className="text-ink">Merge Code</strong> (or select <span className="font-mono text-ink">diary-data.json</span> in <strong className="text-ink">Merge .json File</strong>).</li>
              <li>For zero-internet Wi-Fi sync, share <span className="font-mono text-ink">MyDevLog</span> via Syncthing.</li>
            </ol>
          </div>
        </div>
      </section>

      {/* Collapsible Extra Export & Backup Options */}
      <div>
        <button
          type="button"
          onClick={() => setShowMoreExports((v) => !v)}
          className="flex w-full items-center justify-between rounded-lg border border-line bg-surface px-5 py-3.5 text-left text-sm font-medium text-ink transition-colors hover:bg-surface-hover"
          aria-expanded={showMoreExports}
        >
          <span>More export, .ics & backup options</span>
          {showMoreExports ? (
            <ChevronDown className="h-4 w-4 text-muted" />
          ) : (
            <ChevronRight className="h-4 w-4 text-muted" />
          )}
        </button>

        {showMoreExports && (
          <div className="mt-4 space-y-5">
            {/* Markdown & Backup Grid */}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <section className="flex flex-col justify-between rounded-lg border border-line bg-surface p-5">
          <div>
            <h2 className="text-sm font-semibold text-ink">
              Markdown Export
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Clean, readable Markdown with productivity score, focus sessions,
              tasks, accomplishments, and notes — ready for GitHub or Obsidian.
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => exportDayMarkdown(today)}
              className="flex items-center gap-1.5 rounded-md border border-line bg-canvas px-3 py-2 text-xs font-medium text-ink hover:bg-surface-hover whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5 text-muted" />
              <span>Export Today (.md)</span>
            </button>
            <button
              type="button"
              onClick={exportFullMarkdown}
              className="flex items-center gap-1.5 rounded-md border border-line bg-canvas px-3 py-2 text-xs font-medium text-ink hover:bg-surface-hover whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-muted" />
              <span>Export Full Diary (.md)</span>
            </button>
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-lg border border-line bg-surface p-5">
          <div>
            <div className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-muted" />
              <h2 className="text-sm font-semibold text-ink">
                Offline Calendar (.ics)
              </h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Import `.ics` files from Google Calendar, Apple Calendar, or
              Outlook without internet, or export your events and focus blocks.
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <input
              ref={icsInputRef}
              type="file"
              accept=".ics,text/calendar"
              className="hidden"
              onChange={handlePickIcs}
            />
            <button
              type="button"
              onClick={() => icsInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-md border border-line bg-canvas px-3 py-2 text-xs font-medium text-ink hover:bg-surface-hover whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5 text-muted" />
              <span>Import .ics</span>
            </button>
            <button
              type="button"
              onClick={() => exportIcsFile(true)}
              className="flex items-center gap-1.5 rounded-md border border-line bg-canvas px-3 py-2 text-xs font-medium text-ink hover:bg-surface-hover whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-muted" />
              <span>Export .ics</span>
            </button>
          </div>
        </section>
      </div>

      {/* Focus Defaults & JSON Backup */}
      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="text-sm font-semibold text-ink">
          Focus Defaults & JSON Backup
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="pref-daily-goal"
              className="mb-1 block text-xs text-muted"
            >
              Default Daily Focus Goal (minutes)
            </label>
            <input
              id="pref-daily-goal"
              type="number"
              min={10}
              max={720}
              value={data.preferences.defaultDailyFocusGoalMinutes}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 10 && v <= 720) {
                  updatePreferences({defaultDailyFocusGoalMinutes: v});
                }
              }}
              className="w-40 rounded-md border border-line bg-canvas px-3 py-2 font-mono text-sm tabular-nums text-ink focus:border-accent focus:outline-none"
            />
            <p className="mt-1 text-xs text-faint">
              Used to calculate your 0–100 productivity score each day.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <input
              ref={jsonInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handlePickJson}
            />
            <button
              type="button"
              onClick={exportJsonBackup}
              className="flex items-center gap-1.5 rounded-md border border-line bg-canvas px-3 py-2 text-xs font-medium text-ink hover:bg-surface-hover whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-muted" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-md border border-line bg-canvas px-3 py-2 text-xs font-medium text-ink hover:bg-surface-hover whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5 text-muted" />
              <span>Import JSON</span>
            </button>
          </div>
        </div>
      </section>
          </div>
        )}
      </div>

      {/* Data Safety, Password Lock & Protected Reset */}
      <section className="rounded-lg border border-line bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              {hasResetPassword ? (
                <ShieldCheck className="h-4 w-4 text-heat-3" />
              ) : (
                <Lock className="h-4 w-4 text-muted" />
              )}
              <h2 className="text-sm font-semibold text-ink">
                Data Safety & Local Reset
              </h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              {hasResetPassword
                ? 'Protected with a local password. Clearing all data requires 4 steps including a backup prompt, confirmation phrase, and your password.'
                : 'Set a local password to lock the Clear All Data action so your diary can never be wiped accidentally.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                resetPwInputs();
                setShowPwForm((v) => !v);
              }}
              className="flex items-center gap-1.5 rounded-md border border-line bg-canvas px-3 py-2 text-xs font-medium text-ink hover:bg-surface-hover whitespace-nowrap"
            >
              <Lock className="h-3.5 w-3.5 text-muted" />
              <span>
                {hasResetPassword ? 'Update Password' : 'Set Reset Password'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="flex items-center gap-1.5 rounded-md border border-line bg-canvas px-3 py-2 text-xs font-medium text-danger hover:bg-surface-hover whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear All Data</span>
            </button>
          </div>
        </div>

        {showPwForm && (
          <form
            onSubmit={handleSaveResetPassword}
            className="mt-4 space-y-3 border-t border-line pt-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {hasResetPassword && (
                <div>
                  <label
                    htmlFor="pw-current"
                    className="mb-1 block text-xs text-muted"
                  >
                    Current Password
                  </label>
                  <input
                    id="pw-current"
                    type="password"
                    value={pwCurrent}
                    onChange={(e) => setPwCurrent(e.target.value)}
                    placeholder="Current password"
                    autoComplete="off"
                    className="w-full rounded-md border border-line bg-canvas px-3 py-2 text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                  />
                </div>
              )}
              <div>
                <label
                  htmlFor="pw-new"
                  className="mb-1 block text-xs text-muted"
                >
                  {hasResetPassword ? 'New Password' : 'Password (min 4 chars)'}
                </label>
                <input
                  id="pw-new"
                  type="password"
                  value={pwNew}
                  onChange={(e) => setPwNew(e.target.value)}
                  placeholder="Enter password"
                  autoComplete="off"
                  className="w-full rounded-md border border-line bg-canvas px-3 py-2 text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="pw-confirm"
                  className="mb-1 block text-xs text-muted"
                >
                  Confirm Password
                </label>
                <input
                  id="pw-confirm"
                  type="password"
                  value={pwConfirm}
                  onChange={(e) => setPwConfirm(e.target.value)}
                  placeholder="Confirm password"
                  autoComplete="off"
                  className="w-full rounded-md border border-line bg-canvas px-3 py-2 text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            {pwError && <p className="text-xs text-danger">{pwError}</p>}

            <div className="flex flex-wrap items-center justify-between gap-2">
              {hasResetPassword ? (
                <button
                  type="button"
                  disabled={pwBusy}
                  onClick={handleRemoveResetPassword}
                  className="text-xs text-danger hover:underline disabled:opacity-50"
                >
                  Remove Password Lock
                </button>
              ) : (
                <span className="text-[11px] text-faint">
                  Stored locally as a salted SHA-256 hash (never plain text).
                </span>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    resetPwInputs();
                    setShowPwForm(false);
                  }}
                  className="rounded-md border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-hover"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pwBusy}
                  className="rounded-md bg-accent px-3.5 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-50"
                >
                  {pwBusy
                    ? 'Saving...'
                    : hasResetPassword
                      ? 'Save New Password'
                      : 'Enable Password'}
                </button>
              </div>
            </div>
          </form>
        )}
      </section>

      <ConfirmModal
        open={pendingJson !== null}
        title="Restore JSON backup?"
        description="Importing this JSON file will replace your current tasks, focus sessions, daily logs, and calendar events in this browser. Export a backup first if you want to keep existing entries."
        confirmLabel="Replace & Import"
        destructive
        onCancel={() => setPendingJson(null)}
        onConfirm={() => {
          if (pendingJson) importJsonBackup(pendingJson);
          setPendingJson(null);
        }}
      />

      <ClearDataModal
        open={confirmClearOpen}
        counts={{
          tasks: data.tasks.length,
          sessions: data.focusSessions.filter((s) => s.completed).length,
          dailyLogs: Object.keys(data.dailyLogs).length,
          events: data.calendarEvents.length,
        }}
        hasPassword={hasResetPassword}
        passwordHash={data.preferences.clearPasswordHash}
        passwordSalt={data.preferences.clearPasswordSalt}
        onExportBackupFirst={exportJsonBackup}
        onCancel={() => setConfirmClearOpen(false)}
        onConfirmClear={() => {
          clearAllData();
          setConfirmClearOpen(false);
        }}
      />
    </div>
  );
};
