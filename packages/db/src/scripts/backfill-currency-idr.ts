/**
 * Backfill currency from USD to IDR in the SQLite database.
 * Idempotent — only acts on rows whose currency is still "USD".
 * Also scales the monetary columns by IDR_PER_USD because the original
 * numbers were seeded in USD and would otherwise display as tiny amounts in Rp.
 *
 * Usage: pnpm --filter @office/db exec tsx src/scripts/backfill-currency-idr.ts
 */
import Database from "better-sqlite3";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const IDR_PER_USD = 16_000;

const TARGETS: Array<{ table: string; amountCol: string }> = [
  { table: "business_trips", amountCol: "estimated_budget" },
  { table: "business_trips", amountCol: "cash_advance_amount" },
  { table: "employee_loans", amountCol: "principal_amount" },
  { table: "employee_loans", amountCol: "installment_amount" },
  { table: "loan_payments", amountCol: "amount" },
  { table: "benefit_plan_tiers", amountCol: "monthly_premium" },
  { table: "benefit_enrollments", amountCol: "monthly_premium" },
  { table: "benefit_claims", amountCol: "amount" },
];

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbPath = resolve(__dirname, "../../office.db");
const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

let totalRows = 0;
for (const t of TARGETS) {
  const upd = db
    .prepare(
      `UPDATE ${t.table} SET currency = 'IDR', ${t.amountCol} = ROUND(${t.amountCol} * ?) WHERE currency = 'USD'`,
    )
    .run(IDR_PER_USD);
  if (upd.changes > 0) {
    console.log(
      `  ${t.table}.${t.amountCol}: ${upd.changes} row(s) USD -> IDR (x${IDR_PER_USD})`,
    );
  }
  totalRows += upd.changes;
}
console.log(`Done. Converted ${totalRows} monetary value(s) from USD to IDR.`);
