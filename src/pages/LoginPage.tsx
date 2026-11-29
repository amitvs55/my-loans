import { useState, type FormEvent } from 'react';
import { Wallet, ArrowRight } from 'lucide-react';
import { signIn, signUp } from '../store/session';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import styles from './LoginPage.module.css';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;

type Mode = 'signin' | 'signup';

interface FieldErrors {
  email?: string;
  password?: string;
  confirm?: string;
  form?: string;
}

export default function LoginPage() {
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const isSignUp = mode === 'signup';

  const switchMode = () => {
    setMode(isSignUp ? 'signin' : 'signup');
    setPassword('');
    setConfirm('');
    setErrors({});
  };

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    if (!EMAIL_PATTERN.test(email.trim())) next.email = 'Please enter a valid email address';
    if (!password) next.password = 'Please enter your password';
    else if (isSignUp && password.length < MIN_PASSWORD_LENGTH) {
      next.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
    }
    if (isSignUp && confirm !== password) next.confirm = 'Passwords do not match';
    return next;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const fieldErrors = validate();
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) return;

    setSubmitting(true);
    const error = isSignUp ? await signUp(email, password) : await signIn(email, password);
    setSubmitting(false);
    if (error) setErrors({ form: error });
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
          <h2 className={styles.heading}>{isSignUp ? 'Create account' : 'Sign in'}</h2>

          {errors.form && <p className={styles.formError} role="alert">{errors.form}</p>}

          <Input
            id="login-email"
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={e => {
              setEmail(e.target.value);
              setErrors({});
            }}
            error={errors.email}
            autoFocus
          />
          <Input
            id="login-password"
            label="Password"
            type="password"
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            placeholder={isSignUp ? `At least ${MIN_PASSWORD_LENGTH} characters` : 'Your password'}
            value={password}
            onChange={e => {
              setPassword(e.target.value);
              setErrors({});
            }}
            error={errors.password}
          />
          {isSignUp && (
            <Input
              id="login-confirm"
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter password"
              value={confirm}
              onChange={e => {
                setConfirm(e.target.value);
                setErrors({});
              }}
              error={errors.confirm}
            />
          )}

          <Button
            type="submit"
            fullWidth
            size="lg"
            disabled={submitting}
            icon={<ArrowRight size={18} />}
          >
            {isSignUp ? 'Create account' : 'Sign in'}
          </Button>

          <p className={styles.switch}>
            {isSignUp ? 'Already have an account?' : "Don't have an account?"}{' '}
            <button type="button" className={styles.switchButton} onClick={switchMode}>
              {isSignUp ? 'Sign in' : 'Create one'}
            </button>
          </p>
        </form>
      </Card>

      <p className={styles.note}>Your data stays on this device.</p>
    </div>
  );
}
