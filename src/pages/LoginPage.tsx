import { useState, type FormEvent } from 'react';
import { Wallet, ArrowRight } from 'lucide-react';
import { signIn, signUp, recoverAccount } from '../store/session';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import styles from './LoginPage.module.css';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;

type Mode = 'signin' | 'signup' | 'recover';

const TITLES: Record<Mode, string> = {
  signin: 'Sign in',
  signup: 'Create account',
  recover: 'Reset password',
};

interface FieldErrors {
  email?: string;
  password?: string;
  confirm?: string;
  recoveryCode?: string;
  form?: string;
}

export default function LoginPage() {
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const isNewPassword = mode !== 'signin';

  const switchMode = (next: Mode) => {
    setMode(next);
    setPassword('');
    setConfirm('');
    setRecoveryCode('');
    setErrors({});
  };

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    if (!EMAIL_PATTERN.test(email.trim())) next.email = 'Please enter a valid email address';
    if (mode === 'recover' && !recoveryCode.trim()) next.recoveryCode = 'Please enter your recovery code';
    if (!password) next.password = 'Please enter your password';
    else if (isNewPassword && password.length < MIN_PASSWORD_LENGTH) {
      next.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
    }
    if (isNewPassword && confirm !== password) next.confirm = 'Passwords do not match';
    return next;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const fieldErrors = validate();
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) return;

    setSubmitting(true);
    try {
      if (mode === 'signup') await signUp(email, password);
      else if (mode === 'recover') await recoverAccount(email, recoveryCode, password);
      else await signIn(email, password);
    } catch (error) {
      setErrors({ form: (error as Error).message });
      setSubmitting(false);
    }
  };

  const clearErrorsOnChange = (setter: (value: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setter(e.target.value);
    setErrors({});
  };

  return (
    <div className={styles.page}>
      <div className={styles.brand}>
        <div className={styles.logo}>
          <Wallet size={32} />
        </div>
        <h1 className={styles.title}>My Loans</h1>
        <p className={styles.subtitle}>Track your loans, EMIs and payoff plans</p>
      </div>

      <Card className={styles.card}>
        <form onSubmit={handleSubmit} noValidate className={styles.form}>
          <h2 className={styles.heading}>{TITLES[mode]}</h2>
          {mode === 'recover' && (
            <p className={styles.help}>
              Enter the recovery code you saved when you created your account, then choose a new password.
            </p>
          )}

          {errors.form && <p className={styles.formError} role="alert">{errors.form}</p>}

          <Input
            id="login-email"
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={clearErrorsOnChange(setEmail)}
            error={errors.email}
            autoFocus
          />
          {mode === 'recover' && (
            <Input
              id="login-recovery-code"
              label="Recovery code"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="XXXXX-XXXXX-XXXXX-XXXXX"
              value={recoveryCode}
              onChange={clearErrorsOnChange(setRecoveryCode)}
              error={errors.recoveryCode}
            />
          )}
          <Input
            id="login-password"
            label={mode === 'recover' ? 'New password' : 'Password'}
            type="password"
            autoComplete={isNewPassword ? 'new-password' : 'current-password'}
            placeholder={isNewPassword ? `At least ${MIN_PASSWORD_LENGTH} characters` : 'Your password'}
            value={password}
            onChange={clearErrorsOnChange(setPassword)}
            error={errors.password}
          />
          {isNewPassword && (
            <Input
              id="login-confirm"
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter password"
              value={confirm}
              onChange={clearErrorsOnChange(setConfirm)}
              error={errors.confirm}
            />
          )}

          {mode === 'signin' && (
            <button type="button" className={styles.forgot} onClick={() => switchMode('recover')}>
              Forgot password?
            </button>
          )}

          <Button type="submit" fullWidth size="lg" disabled={submitting} icon={<ArrowRight size={18} />}>
            {submitting ? 'Please wait…' : TITLES[mode]}
          </Button>

          <p className={styles.switch}>
            {mode === 'signin' ? "Don't have an account?" : 'Remembered your account?'}{' '}
            <button
              type="button"
              className={styles.switchButton}
              onClick={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
            >
              {mode === 'signin' ? 'Create one' : 'Sign in'}
            </button>
          </p>
        </form>
      </Card>

      <p className={styles.note}>Your loans sync securely across your devices.</p>
    </div>
  );
}
