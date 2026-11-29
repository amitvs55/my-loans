import { useState, type FormEvent } from 'react';
import { Wallet, ArrowRight } from 'lucide-react';
import { useLoanStore } from '../store/loan-store';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import styles from './LoginPage.module.css';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const login = useLoanStore(s => s.login);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | undefined>();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError('Please enter a valid email address');
      return;
    }
    login(email);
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
          <h2 className={styles.heading}>Sign in</h2>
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
              if (error) setError(undefined);
            }}
            error={error}
            autoFocus
          />
          <Button type="submit" fullWidth size="lg" icon={<ArrowRight size={18} />}>
            Continue
          </Button>
        </form>
      </Card>

      <p className={styles.note}>Your data stays on this device.</p>
    </div>
  );
}
