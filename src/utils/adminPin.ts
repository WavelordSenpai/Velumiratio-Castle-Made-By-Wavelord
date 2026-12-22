import { TEST_BUILD, isTestAdminPinValid } from '../config/testBuild';

const PIN_HASH_STORAGE_KEY = 'velumiratio_admin_pin_hash';

interface StoredPinRecord {
  saltHex: string;
  hashHex: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function computeSaltedSha256Hex(saltHex: string, pin: string): Promise<string> {
  const data = new TextEncoder().encode(`${saltHex}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

function readStoredRecord(): StoredPinRecord | null {
  try {
    const raw = localStorage.getItem(PIN_HASH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPinRecord>;
    if (
      typeof parsed.saltHex === 'string' &&
      parsed.saltHex.length >= 16 &&
      typeof parsed.hashHex === 'string' &&
      parsed.hashHex.length === 64
    ) {
      return { saltHex: parsed.saltHex, hashHex: parsed.hashHex };
    }
    return null;
  } catch {
    return null;
  }
}

export function hasConfiguredAdminPin(): boolean {
  if (TEST_BUILD) return true;
  return readStoredRecord() !== null;
}

export async function setupAdminPin(pin: string): Promise<boolean> {
  if (TEST_BUILD) return isTestAdminPinValid(pin);
  if (!/^\d{4,8}$/.test(pin)) return false;
  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const saltHex = bytesToHex(saltBytes);
  const hashHex = await computeSaltedSha256Hex(saltHex, pin);
  const record: StoredPinRecord = { saltHex, hashHex };
  localStorage.setItem(PIN_HASH_STORAGE_KEY, JSON.stringify(record));
  return true;
}

export async function verifyAdminPin(pin: string): Promise<boolean> {
  // TEST_BUILD = true: PIN 0000 unlocks unified Test Admin mode in AI Studio preview & dev.
  // TEST_BUILD = false: Test PIN is disabled automatically (no backdoor).
  if (TEST_BUILD) {
    return isTestAdminPinValid(pin);
  }

  const record = readStoredRecord();
  if (!record || !/^\d{4,8}$/.test(pin)) return false;
  const candidateHash = await computeSaltedSha256Hex(record.saltHex, pin);
  if (candidateHash.length !== record.hashHex.length) return false;
  let diff = 0;
  for (let i = 0; i < candidateHash.length; i++) {
    diff |= candidateHash.charCodeAt(i) ^ record.hashHex.charCodeAt(i);
  }
  return diff === 0;
}
