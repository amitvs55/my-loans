import type { Loan } from '../types/loan';
import { generateAmortizationSchedule } from './emi';
import { getMonthsElapsed } from './date';

export interface LoanInterest {
  loan: Loan;
  interestPaid: number;
  interestRemaining: number;
  totalInterest: number;
  monthlyInterest: number;
  monthlyPrincipal: number;
}

export function getLoanInterest(loan: Loan): LoanInterest {
  const schedule = generateAmortizationSchedule(loan.principal, loan.annualRate, loan.tenureMonths, loan.emiAmount);
  const elapsed = getMonthsElapsed(loan.startDate);

  let interestPaid = 0;
  let interestRemaining = 0;
  schedule.forEach((entry, index) => {
    if (index < elapsed) interestPaid += entry.interestComponent;
    else interestRemaining += entry.interestComponent;
  });

  const current = schedule[elapsed];
  const monthlyInterest = current?.interestComponent ?? 0;
  const monthlyPrincipal = current ? Math.max(0, current.emi - monthlyInterest) : 0;

  return {
    loan,
    interestPaid,
    interestRemaining,
    totalInterest: interestPaid + interestRemaining,
    monthlyInterest,
    monthlyPrincipal,
  };
}
