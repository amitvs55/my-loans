import { useState, useRef, type FormEvent } from 'react';
import { Database, Download, Upload, Trash2, RefreshCw, Info, User, LogOut, KeyRound, Lock } from 'lucide-react';
import { useLoanStore } from '../store/loan-store';
import { useAuthStore } from '../store/auth-store';
import { logout, regenerateRecoveryCode, changePassword } from '../store/session';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import styles from './SettingsPage.module.css';

const MIN_PASSWORD_LENGTH = 6;

function ChangePassword() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ current?: string; next?: string; confirm?: string }>({});
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const reset = () => {
    setCurrent('');
    setNext('');
    setConfirm('');
    setErrors({});
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const fieldErrors: typeof errors = {};
    if (!current) fieldErrors.current = 'Please enter your current password';
    if (next.length < MIN_PASSWORD_LENGTH) fieldErrors.next = `Must be at least ${MIN_PASSWORD_LENGTH} characters`;
    if (confirm !== next) fieldErrors.confirm = 'Passwords do not match';
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) return;

    setSaving(true);
    try {
      await changePassword(current, next);
      reset();
      setOpen(false);
      setDone(true);
    } catch (error) {
      const message = (error as Error).message;
      setErrors(message.toLowerCase().includes('current') ? { current: message } : { next: message });
    } finally {
      setSaving(false);
    }
  };

  const clearOnChange = (setter: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setter(e.target.value);
    setErrors({});
  };

  return (
    <>
      <div className={styles.actionItem}>
        <div className={styles.actionInfo}>
          <strong>Password</strong>
          <p>{done ? 'Password changed. Other devices were signed out.' : 'Change the password you sign in with'}</p>
        </div>
        {!open && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setOpen(true);
              setDone(false);
            }}
            icon={<Lock size={14} />}
          >
            Change
          </Button>
        )}
      </div>

      {open && (
        <form className={styles.inlineForm} onSubmit={handleSubmit} noValidate>
          <Input
            id="current-password"
            label="Current password"
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={clearOnChange(setCurrent)}
            error={errors.current}
            autoFocus
          />
          <Input
            id="new-password"
            label="New password"
            type="password"
            autoComplete="new-password"
            placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
            value={next}
            onChange={clearOnChange(setNext)}
            error={errors.next}
          />
          <Input
            id="confirm-new-password"
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={clearOnChange(setConfirm)}
            error={errors.confirm}
          />
          <div className={styles.inlineButtons}>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                reset();
                setOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? 'Saving…' : 'Save password'}
            </Button>
          </div>
        </form>
      )}
    </>
  );
}

export default function SettingsPage() {
  const { loadSampleData, clearAllData, exportData, importData } = useLoanStore();
  const currentUser = useAuthStore(s => s.currentUser);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [showNewCode, setShowNewCode] = useState(false);
  const [password, setPassword] = useState('');
  const [codeError, setCodeError] = useState<string | undefined>();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = () => {
    const json = exportData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-loans-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const success = importData(text);
      setImportStatus(success ? 'Data imported successfully!' : 'Invalid file format.');
      setTimeout(() => setImportStatus(null), 3000);
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleLogout = async () => {
    if (await logout()) return;
    if (window.confirm("Some recent changes haven't been saved to your account yet (you may be offline). Log out anyway and lose them?")) {
      await logout({ force: true });
    }
  };

  const handleNewCode = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await regenerateRecoveryCode(password);
    } catch (error) {
      setCodeError((error as Error).message);
    }
  };

  const handleClear = () => {
    if (window.confirm('Are you sure? This will delete all your loan data. This action cannot be undone.')) {
      clearAllData();
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>Settings</h1>
      </div>

      <div className={styles.content}>
        <Card className={styles.section}>
          <h3 className={styles.sectionTitle}>
            <User size={18} /> Account
          </h3>
          <div className={styles.actions}>
            <div className={styles.actionItem}>
              <div className={styles.actionInfo}>
                <strong>Signed in as</strong>
                <p>{currentUser}</p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={handleLogout}
                icon={<LogOut size={14} />}
              >
                Logout
              </Button>
            </div>

            <ChangePassword />

            <div className={styles.actionItem}>
              <div className={styles.actionInfo}>
                <strong>Recovery code</strong>
                <p>Lost your code? Get a new one (the old one stops working)</p>
              </div>
              {!showNewCode && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setShowNewCode(true)}
                  icon={<KeyRound size={14} />}
                >
                  New code
                </Button>
              )}
            </div>

            {showNewCode && (
              <form className={styles.inlineForm} onSubmit={handleNewCode} noValidate>
                <Input
                  id="settings-password"
                  label="Confirm your password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={e => {
                    setPassword(e.target.value);
                    setCodeError(undefined);
                  }}
                  error={codeError}
                  autoFocus
                />
                <div className={styles.inlineButtons}>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setShowNewCode(false);
                      setPassword('');
                      setCodeError(undefined);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={!password}>
                    Get new code
                  </Button>
                </div>
              </form>
            )}
          </div>
        </Card>

        <Card className={styles.section}>
          <h3 className={styles.sectionTitle}>
            <Database size={18} /> Data Management
          </h3>

          <div className={styles.actions}>
            <div className={styles.actionItem}>
              <div className={styles.actionInfo}>
                <strong>Load Sample Data</strong>
                <p>Add 2 demo loans to explore the app</p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={loadSampleData}
                icon={<RefreshCw size={14} />}
              >
                Load
              </Button>
            </div>

            <div className={styles.actionItem}>
              <div className={styles.actionInfo}>
                <strong>Export Data</strong>
                <p>Download all loan data as JSON</p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={handleExport}
                icon={<Download size={14} />}
              >
                Export
              </Button>
            </div>

            <div className={styles.actionItem}>
              <div className={styles.actionInfo}>
                <strong>Import Data</strong>
                <p>Restore from a JSON backup file</p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
                icon={<Upload size={14} />}
              >
                Import
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleImport}
                style={{ display: 'none' }}
              />
            </div>

            {importStatus && (
              <p className={styles.status}>{importStatus}</p>
            )}

            <div className={styles.divider} />

            <div className={styles.actionItem}>
              <div className={styles.actionInfo}>
                <strong>Clear All Data</strong>
                <p>Delete all loans and payments permanently</p>
              </div>
              <Button
                size="sm"
                variant="danger"
                onClick={handleClear}
                icon={<Trash2 size={14} />}
              >
                Clear
              </Button>
            </div>
          </div>
        </Card>

        <Card className={styles.section}>
          <h3 className={styles.sectionTitle}>
            <Info size={18} /> About
          </h3>
          <div className={styles.about}>
            <p><strong>My Loans</strong> — Loan Management App</p>
            <p>Version 1.0.0</p>
            <p>Your loans are saved to your account and sync across all your devices.</p>
            <div className={styles.features}>
              <span className={styles.featureTag}>EMI Calculator</span>
              <span className={styles.featureTag}>Amortization</span>
              <span className={styles.featureTag}>Payoff Acceleration</span>
              <span className={styles.featureTag}>Avalanche Strategy</span>
              <span className={styles.featureTag}>Snowball Strategy</span>
              <span className={styles.featureTag}>Payment Tracking</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
