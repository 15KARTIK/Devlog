import React, {useEffect, useState} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Download,
  Eye,
  EyeOff,
  Lock,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {verifyPasswordRecord} from '../utils/password';

const CONFIRM_PHRASE = 'DELETE ALL DATA';

interface ClearDataModalProps {
  open: boolean;
  counts: {
    tasks: number;
    sessions: number;
    dailyLogs: number;
    events: number;
  };
  hasPassword: boolean;
  passwordHash?: string;
  passwordSalt?: string;
  onExportBackupFirst: () => void;
  onConfirmClear: () => void;
  onCancel: () => void;
}

export const ClearDataModal: React.FC<ClearDataModalProps> = ({
  open,
  counts,
  hasPassword,
  passwordHash,
  passwordSalt,
  onExportBackupFirst,
  onConfirmClear,
  onCancel,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [backupDownloaded, setBackupDownloaded] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [typedPhrase, setTypedPhrase] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordVerified, setPasswordVerified] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [noPasswordAck, setNoPasswordAck] = useState(false);
  const [finalAck, setFinalAck] = useState(false);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (open) {
      setStep(1);
      setBackupDownloaded(false);
      setAcknowledged(false);
      setTypedPhrase('');
      setPasswordInput('');
      setShowPassword(false);
      setPasswordVerified(false);
      setPasswordError('');
      setNoPasswordAck(false);
      setFinalAck(false);
      setVerifying(false);
    }
  }, [open]);

  if (!open) return null;

  const canLeaveStep2 =
    acknowledged && typedPhrase.trim().toUpperCase() === CONFIRM_PHRASE;

  const handleVerifyPasswordAndContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasPassword) {
      if (noPasswordAck) setStep(4);
      return;
    }
    setPasswordError('');
    setVerifying(true);
    try {
      const ok = await verifyPasswordRecord(
        passwordInput,
        passwordSalt,
        passwordHash,
      );
      if (!ok) {
        setPasswordError('Incorrect reset password. Please try again.');
        setPasswordVerified(false);
        return;
      }
      setPasswordVerified(true);
      setStep(4);
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-data-modal-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-lg rounded-lg border border-line bg-surface p-5 text-ink shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-line pb-3.5">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
            <div>
              <h2
                id="clear-data-modal-title"
                className="text-base font-semibold text-ink"
              >
                Clear All Local Data
              </h2>
              <p className="mt-0.5 font-mono text-xs tabular-nums text-muted">
                Step {step} of 4 · Protected reset
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded p-1 text-muted hover:bg-surface-hover hover:text-ink"
            aria-label="Cancel and close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step Progress Bar */}
        <div className="mt-4 grid grid-cols-4 gap-1.5" aria-hidden="true">
          {[1, 2, 3, 4].map((num) => (
            <div
              key={num}
              className={`h-1.5 rounded-full transition-colors ${
                num <= step ? 'bg-danger' : 'bg-subtle'
              }`}
            />
          ))}
        </div>

        {/* Step 1: Impact Review & Backup */}
        {step === 1 && (
          <div className="mt-5 space-y-4">
            <p className="text-sm leading-relaxed text-muted">
              This will permanently erase the following local records stored in
              this browser:
            </p>
            <div className="grid grid-cols-2 gap-2 rounded-md border border-line bg-canvas p-3 font-mono text-xs tabular-nums">
              <div>
                <span className="text-faint">Tasks:</span>{' '}
                <strong className="text-ink">{counts.tasks}</strong>
              </div>
              <div>
                <span className="text-faint">Focus sessions:</span>{' '}
                <strong className="text-ink">{counts.sessions}</strong>
              </div>
              <div>
                <span className="text-faint">Daily logs:</span>{' '}
                <strong className="text-ink">{counts.dailyLogs}</strong>
              </div>
              <div>
                <span className="text-faint">Calendar events:</span>{' '}
                <strong className="text-ink">{counts.events}</strong>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-canvas p-3">
              <p className="text-xs text-muted">
                Strongly recommended: save a backup file before deleting.
              </p>
              <button
                type="button"
                onClick={() => {
                  onExportBackupFirst();
                  setBackupDownloaded(true);
                }}
                className="flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-hover whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 text-muted" />
                <span>
                  {backupDownloaded ? 'Backup Downloaded' : 'Download Backup'}
                </span>
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onCancel}
                className="rounded-md border border-line bg-canvas px-4 py-2 text-xs font-medium text-ink hover:bg-surface-hover"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="flex items-center gap-1.5 rounded-md bg-danger px-4 py-2 text-xs font-medium text-white hover:opacity-90"
              >
                <span>Continue</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Explicit Acknowledgement & Confirmation Phrase */}
        {step === 2 && (
          <div className="mt-5 space-y-4">
            <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-line bg-canvas p-3 text-xs leading-relaxed text-ink">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(e) => setAcknowledged(e.target.checked)}
                className="mt-0.5 rounded border-line accent-danger"
              />
              <span>
                I understand that clearing all data permanently removes every
                task, focus session, daily log, note, and calendar event in this
                browser and cannot be undone.
              </span>
            </label>

            <div>
              <label
                htmlFor="confirm-delete-phrase"
                className="mb-1.5 block text-xs text-muted"
              >
                Type{' '}
                <strong className="font-mono text-ink">{CONFIRM_PHRASE}</strong>{' '}
                to continue:
              </label>
              <input
                id="confirm-delete-phrase"
                type="text"
                value={typedPhrase}
                onChange={(e) => setTypedPhrase(e.target.value)}
                placeholder={CONFIRM_PHRASE}
                autoComplete="off"
                className="w-full rounded-md border border-line bg-canvas px-3 py-2 font-mono text-sm text-ink placeholder:text-faint focus:border-danger focus:outline-none"
                autoFocus
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="flex items-center gap-1 rounded-md border border-line bg-canvas px-3.5 py-2 text-xs font-medium text-ink hover:bg-surface-hover"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onCancel}
                  className="rounded-md border border-line bg-canvas px-4 py-2 text-xs font-medium text-ink hover:bg-surface-hover"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!canLeaveStep2}
                  onClick={() => setStep(3)}
                  className="flex items-center gap-1.5 rounded-md bg-danger px-4 py-2 text-xs font-medium text-white hover:opacity-90 disabled:opacity-40"
                >
                  <span>Next Step</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Password Verification */}
        {step === 3 && (
          <form
            onSubmit={handleVerifyPasswordAndContinue}
            className="mt-5 space-y-4"
          >
            {hasPassword ? (
              <>
                <div className="flex items-start gap-2.5 text-sm text-muted">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
                  <p>
                    Enter your <strong className="text-ink">reset protection password</strong>{' '}
                    to unlock the final delete step.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="verify-clear-password"
                    className="mb-1.5 block text-xs text-muted"
                  >
                    Reset Password
                  </label>
                  <div className="relative">
                    <input
                      id="verify-clear-password"
                      type={showPassword ? 'text' : 'password'}
                      value={passwordInput}
                      onChange={(e) => {
                        setPasswordInput(e.target.value);
                        setPasswordError('');
                      }}
                      placeholder="Enter your reset password"
                      autoComplete="off"
                      className="w-full rounded-md border border-line bg-canvas px-3 py-2 pr-10 text-sm text-ink placeholder:text-faint focus:border-danger focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted hover:text-ink"
                      aria-label={
                        showPassword ? 'Hide password' : 'Show password'
                      }
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {passwordError && (
                    <p className="mt-1.5 text-xs text-danger">
                      {passwordError}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <div className="space-y-3 rounded-md border border-line bg-canvas p-3.5">
                <div className="flex items-start gap-2 text-xs text-amber">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    No reset password is set yet. You can close this dialog to
                    set a password in <strong>Folder & Export</strong>, or check
                    below to continue to the final step.
                  </span>
                </div>
                <label className="flex cursor-pointer items-start gap-2 text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={noPasswordAck}
                    onChange={(e) => setNoPasswordAck(e.target.checked)}
                    className="mt-0.5 rounded border-line accent-danger"
                  />
                  <span>Continue without a reset password</span>
                </label>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="flex items-center gap-1 rounded-md border border-line bg-canvas px-3.5 py-2 text-xs font-medium text-ink hover:bg-surface-hover"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onCancel}
                  className="rounded-md border border-line bg-canvas px-4 py-2 text-xs font-medium text-ink hover:bg-surface-hover"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    verifying ||
                    (hasPassword ? !passwordInput.trim() : !noPasswordAck)
                  }
                  className="flex items-center gap-1.5 rounded-md bg-danger px-4 py-2 text-xs font-medium text-white hover:opacity-90 disabled:opacity-40"
                >
                  <span>{verifying ? 'Checking...' : 'Verify & Continue'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Step 4: Final Permanent Delete */}
        {step === 4 && (
          <div className="mt-5 space-y-4">
            <div className="rounded-md border border-danger/40 bg-danger/10 p-3.5 text-xs leading-relaxed text-ink">
              <p className="font-semibold text-danger">Final Warning</p>
              <p className="mt-1">
                All local browser entries will be wiped right now. Files already
                saved inside your linked File Explorer folder will stay untouched
                until you overwrite/sync them.
                {hasPassword && passwordVerified
                  ? ' Your reset password lock will stay active.'
                  : ''}
              </p>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-ink">
              <input
                type="checkbox"
                checked={finalAck}
                onChange={(e) => setFinalAck(e.target.checked)}
                className="mt-0.5 rounded border-line accent-danger"
              />
              <span>Yes, permanently delete all my local diary data now.</span>
            </label>

            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="flex items-center gap-1 rounded-md border border-line bg-canvas px-3.5 py-2 text-xs font-medium text-ink hover:bg-surface-hover"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onCancel}
                  className="rounded-md border border-line bg-canvas px-4 py-2 text-xs font-medium text-ink hover:bg-surface-hover"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!finalAck}
                  onClick={onConfirmClear}
                  className="flex items-center gap-1.5 rounded-md bg-danger px-4 py-2 text-xs font-medium text-white hover:opacity-90 disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Permanently Clear All Data</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
