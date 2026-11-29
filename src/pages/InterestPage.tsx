import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { Percent, ChevronRight } from 'lucide-react';
import { useLoanStore } from '../store/loan-store';
import { getLoanInterest } from '../utils/interest';
import { formatINR } from '../utils/currency';
import Card from '../components/ui/Card';
import ProgressBar from '../components/ui/ProgressBar';
import EmptyState from '../components/ui/EmptyState';
import Button from '../components/ui/Button';
import styles from './InterestPage.module.css';

export default function InterestPage() {
  const loansRecord = useLoanStore(s => s.loans);
  const navigate = useNavigate();

  const { rows, totals } = useMemo(() => {
    const rows = Object.values(loansRecord)
      .filter(l => l.status !== 'paid')
      .map(getLoanInterest)
      .sort((a, b) => b.monthlyInterest - a.monthlyInterest);

    const totals = rows.reduce(
      (t, r) => ({
        paid: t.paid + r.interestPaid,
        remaining: t.remaining + r.interestRemaining,
        monthlyInterest: t.monthlyInterest + r.monthlyInterest,
        monthlyEmi: t.monthlyEmi + (r.monthlyInterest + r.monthlyPrincipal),
        principal: t.principal + r.loan.principal,
      }),
      { paid: 0, remaining: 0, monthlyInterest: 0, monthlyEmi: 0, principal: 0 }
    );
    return { rows, totals };
  }, [loansRecord]);

  if (rows.length === 0) {
    return (
      <div className={styles.page}>
        <div className={styles.header}>
          <h1 className={styles.title}>Interest</h1>
        </div>
        <EmptyState
          icon={<Percent size={32} />}
          title="No Active Loans"
          description="Add a loan to see how much interest you're paying."
          action={<Button onClick={() => navigate('/add-loan')}>Add a Loan</Button>}
        />
      </div>
    );
  }

  const totalInterest = totals.paid + totals.remaining;
  const interestShare = totals.monthlyEmi > 0 ? (totals.monthlyInterest / totals.monthlyEmi) * 100 : 0;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>Interest</h1>
        <span className={styles.badge}>{rows.length} loans</span>
      </div>

      <Card variant="accent" className={styles.summary}>
        <p className={styles.summaryLabel}>Interest this month</p>
        <p className={styles.summaryAmount}>{formatINR(totals.monthlyInterest)}</p>
        <p className={styles.summaryNote}>
          {Math.round(interestShare)}% of your {formatINR(totals.monthlyEmi)} EMIs · {formatINR(totals.monthlyEmi - totals.monthlyInterest)} goes to principal
        </p>

        <div className={styles.divider} />

        <div className={styles.summaryStats}>
          <div>
            <p className={styles.statLabel}>Interest paid so far</p>
            <p className={styles.statValue}>{formatINR(totals.paid)}</p>
          </div>
          <div>
            <p className={styles.statLabel}>Interest remaining</p>
            <p className={styles.statValue}>{formatINR(totals.remaining)}</p>
          </div>
        </div>
        <p className={styles.summaryFoot}>
          Total interest over all loans: {formatINR(totalInterest)} on {formatINR(totals.principal)} borrowed
        </p>
      </Card>

      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>By loan</h2>
        <span className={styles.sectionHint}>Highest monthly interest first</span>
      </div>

      <div className={`${styles.list} stagger-children`}>
        {rows.map(r => {
          const paidShare = r.totalInterest > 0 ? (r.interestPaid / r.totalInterest) * 100 : 0;
          return (
            <Card key={r.loan.id} className={styles.loanCard} onClick={() => navigate(`/loan/${r.loan.id}`)}>
              <div className={styles.loanTop}>
                <div className={styles.loanName}>
                  <strong>{r.loan.name}</strong>
                  <span>{r.loan.annualRate}% · EMI {formatINR(r.loan.emiAmount)}</span>
                </div>
                <ChevronRight size={18} className={styles.chevron} />
              </div>

              <div className={styles.monthly}>
                <span>This month</span>
                <span>
                  <strong className={styles.interestText}>{formatINR(r.monthlyInterest)}</strong> interest ·{' '}
                  {formatINR(r.monthlyPrincipal)} principal
                </span>
              </div>

              <ProgressBar percentage={paidShare} color="var(--color-overdue)" />

              <div className={styles.loanStats}>
                <div>
                  <span>Interest paid</span>
                  <strong>{formatINR(r.interestPaid)}</strong>
                </div>
                <div>
                  <span>Interest remaining</span>
                  <strong>{formatINR(r.interestRemaining)}</strong>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <p className={styles.footnote}>
        Estimated from each loan's EMI schedule (reducing balance). The interest part of an EMI shrinks every month as
        the balance goes down.
      </p>
    </div>
  );
}
