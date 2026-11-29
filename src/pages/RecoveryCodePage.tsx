import { useState } from 'react';
import { KeyRound, Copy, Check, ArrowRight } from 'lucide-react';
import { dismissRecoveryCode } from '../store/session';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import styles from './LoginPage.module.css';

export default function RecoveryCodePage({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.brand}>
        <div className={styles.logo}>
          <KeyRound size={32} />
        </div>
        <h1 className={styles.title}>Save your recovery code</h1>
        <p className={styles.subtitle}>You'll need it if you ever forget your password.</p>
      </div>

      <Card className={styles.card}>
        <div className={styles.form}>
          <p className={styles.code} aria-label="Recovery code">{code}</p>
          <p className={styles.help}>
            Write it down or store it in your password manager. It's shown only once, and nobody can recover
            your account without it.
          </p>
          <Button
            variant="secondary"
            fullWidth
            onClick={copy}
            icon={copied ? <Check size={16} /> : <Copy size={16} />}
          >
            {copied ? 'Copied' : 'Copy code'}
          </Button>
          <label className={styles.checkbox}>
            <input type="checkbox" checked={saved} onChange={e => setSaved(e.target.checked)} />
            I've saved my recovery code somewhere safe
          </label>
          <Button fullWidth size="lg" disabled={!saved} onClick={dismissRecoveryCode} icon={<ArrowRight size={18} />}>
            Continue
          </Button>
        </div>
      </Card>
    </div>
  );
}
