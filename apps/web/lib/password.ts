import { hash, verify } from "@node-rs/argon2";

// Argon2id = 2 (matches the library's Algorithm enum). Using the literal
// because the enum is a `const enum` and can't be imported with
// `isolatedModules` enabled.
const PARAMS = {
  algorithm: 2 as const,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

const DUMMY_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$Y29uc3RhbnRfc2FsdF8xMjM$YvF3vDKjk3xO7Q4n5K2wL0M0c8rN1bM2h4R1T6sC5tk";

export async function hashPassword(plain: string): Promise<string> {
  return hash(plain, PARAMS);
}

export async function verifyPassword(
  storedHash: string | null,
  plain: string,
): Promise<boolean> {
  if (!storedHash) return false;
  try {
    return await verify(storedHash, plain);
  } catch {
    return false;
  }
}

/**
 * Runs a constant-time password check against a fixed dummy hash.
 * Used to avoid user-enumeration timing attacks when the user does not
 * exist or has no password set.
 */
export async function verifyAgainstDummy(plain: string): Promise<boolean> {
  try {
    return await verify(DUMMY_HASH, plain);
  } catch {
    return false;
  }
}
