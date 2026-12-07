import { keccak_256 } from "@noble/hashes/sha3";

// Address checks that mirror the backend's chain family handlers
// (Catalog/Chains/{Evm,Stellar,Svm}). The backend validates again; this gives
// instant feedback and the exact canonical form the PIN step-up is bound to.

export type ChainFamily = "evm" | "stellar" | "svm";

export function chainFamily(chainId: string): ChainFamily | null {
  if (/^eip155:\d+$/.test(chainId)) return "evm";
  if (/^stellar:[a-z]+$/.test(chainId)) return "stellar";
  if (/^solana:[a-z-]+$/.test(chainId)) return "svm";
  return null;
}

const FAMILY_NAME: Record<ChainFamily, string> = { evm: "EVM", stellar: "Stellar", svm: "Solana" };
export const familyName = (chainId: string) => {
  const f = chainFamily(chainId);
  return f ? FAMILY_NAME[f] : "network";
};

/** The backend's canonical form of a valid address, or null if it isn't valid on that chain. */
export function canonicalAddress(chainId: string, raw: string): string | null {
  const address = raw.trim();
  switch (chainFamily(chainId)) {
    case "evm":
      return evm(address);
    case "stellar":
      return stellar(address) ? address : null;
    case "svm":
      return base58Length(address) === 32 ? address : null;
    default:
      return null;
  }
}

// EIP-55: mixed case must match the checksum; all-lower or all-upper is accepted and checksummed.
function evm(address: string): string | null {
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) return null;
  const hex = address.slice(2);
  const checksummed = eip55(hex.toLowerCase());
  const mixed = /[a-f]/.test(hex) && /[A-F]/.test(hex);
  if (mixed && hex !== checksummed) return null;
  return `0x${checksummed}`;
}

function eip55(lower: string): string {
  const hash = keccak_256(new TextEncoder().encode(lower));
  let out = "";
  for (let i = 0; i < lower.length; i++) {
    const nibble = (hash[i >> 1] >> (i % 2 === 0 ? 4 : 0)) & 0xf;
    out += nibble >= 8 ? lower[i].toUpperCase() : lower[i];
  }
  return out;
}

// Stellar account strkey: 56 chars base32, version byte G (6 << 3), CRC16-XModem little-endian.
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function stellar(address: string): boolean {
  if (address.length !== 56 || !/^[A-Z2-7]+$/.test(address)) return false;
  const bytes: number[] = [];
  let bits = 0;
  let value = 0;
  for (const c of address) {
    value = (value << 5) | B32.indexOf(c);
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  if (bytes.length !== 35 || bytes[0] !== 6 << 3) return false;
  let crc = 0;
  for (const b of bytes.slice(0, 33)) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return bytes[33] === (crc & 0xff) && bytes[34] === crc >> 8;
}

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function base58Length(address: string): number {
  if (!address || address.length > 64 || [...address].some((c) => !B58.includes(c))) return -1;
  const bytes: number[] = [];
  for (const c of address) {
    let carry = B58.indexOf(c);
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i] * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  let zeros = 0;
  while (address[zeros] === "1") zeros++;
  return bytes.length + zeros;
}

/** "GAGQBS7U…6EIQ" */
export const shortAddress = (a: string) => (a.length > 16 ? `${a.slice(0, 8)}…${a.slice(-4)}` : a);
