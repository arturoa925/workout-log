import { getMeta, putMeta } from "./db";

const LOCK_KEY = "workout-log-lock";
const UNLOCKED_KEY = "workout-log-unlocked";
const ITERATIONS = 120_000;

type LockRecord = {
  salt: string;
  hash: string;
  iterations: number;
};

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function hashPassword(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<string> {
  const saltCopy = new Uint8Array(salt.byteLength);
  saltCopy.set(salt);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return bytesToBase64(
    new Uint8Array(
      await crypto.subtle.deriveBits(
        { name: "PBKDF2", salt: saltCopy, iterations, hash: "SHA-256" },
        key,
        256,
      ),
    ),
  );
}

function markUnlocked(): void {
  localStorage.setItem(UNLOCKED_KEY, "1");
}

export function isUnlocked(): boolean {
  return localStorage.getItem(UNLOCKED_KEY) === "1";
}

export function lockApp(): void {
  localStorage.removeItem(UNLOCKED_KEY);
}

export async function hasPassword(): Promise<boolean> {
  return (await getMeta<LockRecord>(LOCK_KEY)) != null;
}

export async function setPassword(password: string): Promise<void> {
  if (password.length < 4) throw Error("Use at least 4 characters.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await hashPassword(password, salt, ITERATIONS);
  await putMeta(LOCK_KEY, {
    salt: bytesToBase64(salt),
    hash,
    iterations: ITERATIONS,
  });
  markUnlocked();
}

export async function verifyPassword(password: string): Promise<boolean> {
  const record = await getMeta<LockRecord>(LOCK_KEY);
  if (!record) return false;
  const hash = await hashPassword(
    password,
    base64ToBytes(record.salt),
    record.iterations || ITERATIONS,
  );
  if (hash.length !== record.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i += 1) {
    diff |= hash.charCodeAt(i) ^ record.hash.charCodeAt(i);
  }
  return diff === 0;
}

export async function changePassword(
  currentPassword: string,
  nextPassword: string,
): Promise<void> {
  if (!(await verifyPassword(currentPassword))) {
    throw Error("Current password is wrong.");
  }
  await setPassword(nextPassword);
}

export function unlockSession(): void {
  markUnlocked();
}
