/**
 * Backfill dev passwords for any users that don't have one yet.
 * Idempotent — only fills in rows where `password_hash IS NULL`.
 *
 * Usage: pnpm --filter @office/db exec tsx src/scripts/backfill-passwords.ts
 */
import { hash } from "@node-rs/argon2";
import { isNull } from "drizzle-orm";
import { db, schema } from "../index";

const DEFAULT_PASSWORD = "office123";

const ARGON2_PARAMS = {
  algorithm: 2 as const,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

async function main() {
  const passwordHash = await hash(DEFAULT_PASSWORD, ARGON2_PARAMS);
  const result = await db
    .update(schema.users)
    .set({
      passwordHash,
      mustResetPassword: true,
      emailVerified: true,
      failedLoginCount: 0,
      lockedUntil: null,
      updatedAt: new Date(),
    })
    .where(isNull(schema.users.passwordHash))
    .returning({ id: schema.users.id, email: schema.users.email });

  console.log(
    `Backfilled ${result.length} user(s) with default password "${DEFAULT_PASSWORD}".`,
  );
  for (const row of result) {
    console.log(`  - ${row.email}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
