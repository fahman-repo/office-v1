/**
 * Equal monthly installment for a loan, computed with the standard
 * amortization formula. Annual interest rate is a percentage (0 = interest
 * free). Pure client/server-safe math — pull the same function into the
 * create route and the form's live preview without importing server deps.
 */
export function installment(
  principal: number,
  annualInterestRate: number,
  termMonths: number,
): number {
  if (!Number.isFinite(principal) || principal < 0) principal = 0;
  if (!Number.isFinite(termMonths) || termMonths <= 0) return 0;
  const monthlyRate = (annualInterestRate || 0) / 100 / 12;
  if (monthlyRate === 0) return principal / termMonths;
  const factor = Math.pow(1 + monthlyRate, termMonths);
  if (!Number.isFinite(factor) || factor <= 1) return principal / termMonths;
  return (principal * monthlyRate * factor) / (factor - 1);
}

/** Total amount repaid over the term (installment x term). */
export function totalRepayment(
  principal: number,
  annualInterestRate: number,
  termMonths: number,
): number {
  const m = installment(principal, annualInterestRate, termMonths);
  return m * termMonths;
}

/** Interest portion of the total repayment. */
export function totalInterest(
  principal: number,
  annualInterestRate: number,
  termMonths: number,
): number {
  return Math.max(0, totalRepayment(principal, annualInterestRate, termMonths) - principal);
}