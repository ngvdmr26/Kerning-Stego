import { crc32, crc32Hex } from './crc32';
import { bitsToBytes, bitsToNumber, bytesToBits } from './bits';
import { decryptBytes, encryptBytes } from './crypto';

/**
 * Единый служебный формат APROSH LAB (v2)
 * ---------------------------------------
 * [0..1]   магия 'AS' (0x4153)
 * [2]      версия формата (2)
 * [3]      идентификатор метода
 * [4]      флаги: bit0 — payload зашифрован AES-GCM
 * [5..6]   длина сохранённого payload, uint16 BE
 * [7..10]  CRC-32 сохранённого payload
 * [11..]   payload (UTF-8 либо salt+iv+ciphertext)
 */

export const MAGIC_HI = 0x41;
export const MAGIC_LO = 0x53;
export const MAGIC = 0x4153;
export const LEGACY_MAGIC = 0x4150; // старые контейнеры APROSH-1
export const VERSION = 2;
export const HEADER_BYTES = 11;
export const HEADER_BITS = HEADER_BYTES * 8;
export const LEGACY_HEADER_BITS = 64;
export const MAX_PAYLOAD_BYTES = 65535;
export const FLAG_ENCRYPTED = 1;

export const METHOD_IDS = {
  aprosh: 1,
  wordspacing: 2,
  zerowidth: 3,
  homoglyph: 4,
  punctuation: 5,
  formatting: 6,
  linguistic: 7,
  'image-lsb': 8,
  'image-rgb': 9,
  'audio-wav': 10,
} as const;

export type MethodId = (typeof METHOD_IDS)[keyof typeof METHOD_IDS];

export interface PayloadHeader {
  magic: number;
  version: number;
  methodId: number;
  flags: number;
  encrypted: boolean;
  length: number;
  crc: number;
  headerBits: number;
  totalBits: number;
}

export type ParseResult =
  | { ok: true; message: string; header: PayloadHeader; encrypted: boolean; crc: string }
  | { ok: false; code: string; message: string; header?: Partial<PayloadHeader> };

function frame(body: Uint8Array, methodId: number, flags: number): number[] {
  const crc = crc32(body);
  const header = [
    MAGIC_HI,
    MAGIC_LO,
    VERSION,
    methodId & 0xff,
    flags,
    (body.length >> 8) & 0xff,
    body.length & 0xff,
    (crc >>> 24) & 0xff,
    (crc >>> 16) & 0xff,
    (crc >>> 8) & 0xff,
    crc & 0xff,
  ];
  const all = new Uint8Array(header.length + body.length);
  all.set(header, 0);
  all.set(body, header.length);
  return bytesToBits(all);
}

export function buildPayloadSync(
  secret: string,
  methodId: number
): { bits: number[]; payloadBytes: number; encrypted: false } {
  const plain = new TextEncoder().encode(secret);
  if (plain.length > MAX_PAYLOAD_BYTES) {
    throw new Error(`Сообщение слишком длинное: ${plain.length} байт, максимум ${MAX_PAYLOAD_BYTES}.`);
  }
  return { bits: frame(plain, methodId, 0), payloadBytes: plain.length, encrypted: false };
}

export async function buildPayload(
  secret: string,
  methodId: number,
  password?: string
): Promise<{ bits: number[]; payloadBytes: number; encrypted: boolean }> {
  if (!password) return buildPayloadSync(secret, methodId);
  const plain = new TextEncoder().encode(secret);
  if (plain.length > MAX_PAYLOAD_BYTES) {
    throw new Error(`Сообщение слишком длинное: ${plain.length} байт, максимум ${MAX_PAYLOAD_BYTES}.`);
  }
  const body = await encryptBytes(plain, password);
  return {
    bits: frame(body, methodId, FLAG_ENCRYPTED),
    payloadBytes: body.length,
    encrypted: true,
  };
}

export function peekHeader(bits: number[]): Partial<PayloadHeader> | null {
  if (bits.length < 24) return null;
  return {
    magic: bitsToNumber(bits, 0, 16),
    version: bitsToNumber(bits, 16, 8),
    methodId: bitsToNumber(bits, 24, 8),
    flags: bits.length >= 40 ? bitsToNumber(bits, 32, 8) : 0,
    length: bits.length >= 56 ? bitsToNumber(bits, 40, 16) : 0,
    crc: bits.length >= 88 ? bitsToNumber(bits, 56, 32) : 0,
  };
}

interface Shell {
  header: PayloadHeader;
  body: Uint8Array;
  storedCrc: number;
}

type ShellResult = { ok: true; shell: Shell } | { ok: false; code: string; message: string; header?: Partial<PayloadHeader> };

function parseShell(bits: number[], expectedMethodId?: number): ShellResult {
  if (bits.length < HEADER_BITS) {
    return {
      ok: false,
      code: 'short',
      message: `Служебный заголовок не помещается: ${bits.length} бит, нужно ${HEADER_BITS}.`,
    };
  }
  const magic = bitsToNumber(bits, 0, 16);
  if (magic !== MAGIC) {
    return { ok: false, code: 'no-header', message: 'Маркер APROSH LAB не найден в этом контейнере.' };
  }
  const version = bitsToNumber(bits, 16, 8);
  if (version !== VERSION) {
    return { ok: false, code: 'version', message: `Неизвестная версия формата: ${version}.` };
  }
  const methodId = bitsToNumber(bits, 24, 8);
  const flags = bitsToNumber(bits, 32, 8);
  const length = bitsToNumber(bits, 40, 16);
  const storedCrc = bitsToNumber(bits, 56, 32);
  const encrypted = Boolean(flags & FLAG_ENCRYPTED);
  const totalBits = HEADER_BITS + length * 8;

  if (expectedMethodId !== undefined && methodId !== expectedMethodId) {
    return {
      ok: false,
      code: 'method-mismatch',
      message: `Контейнер создан другим методом (id ${methodId}).`,
      header: { methodId },
    };
  }
  if (bits.length < totalBits) {
    return {
      ok: false,
      code: 'truncated',
      message: `Данные обрезаны: заголовок сообщает ${length} байт, доступно ${Math.floor(
        Math.max(0, bits.length - HEADER_BITS) / 8
      )} байт.`,
      header: { methodId, length, encrypted },
    };
  }

  const body = bitsToBytes(bits, HEADER_BITS, length * 8);
  const actualCrc = crc32(body);
  if (actualCrc !== storedCrc) {
    return {
      ok: false,
      code: 'crc',
      message: `Контрольная сумма не совпала: ожидалось ${crc32Hex(storedCrc)}, получено ${crc32Hex(
        actualCrc
      )}.`,
      header: { methodId, length, encrypted },
    };
  }

  return {
    ok: true,
    shell: {
      header: {
        magic,
        version,
        methodId,
        flags,
        encrypted,
        length,
        crc: storedCrc,
        headerBits: HEADER_BITS,
        totalBits,
      },
      body,
      storedCrc,
    },
  };
}

export function parsePayloadSync(bits: number[], expectedMethodId?: number): ParseResult {
  const shell = parseShell(bits, expectedMethodId);
  if (!shell.ok) return { ok: false, code: shell.code, message: shell.message, header: shell.header };
  if (shell.shell.header.encrypted) {
    return {
      ok: false,
      code: 'password-required',
      message: 'Сообщение зашифровано: введите пароль.',
      header: shell.shell.header,
    };
  }
  let message: string;
  try {
    message = new TextDecoder('utf-8', { fatal: true }).decode(shell.shell.body);
  } catch {
    return {
      ok: false,
      code: 'utf8',
      message: 'Полезная нагрузка не является корректной строкой UTF-8.',
      header: shell.shell.header,
    };
  }
  return {
    ok: true,
    message,
    encrypted: false,
    crc: crc32Hex(shell.shell.storedCrc),
    header: shell.shell.header,
  };
}

export async function parsePayload(
  bits: number[],
  expectedMethodId?: number,
  password?: string
): Promise<ParseResult> {
  const shell = parseShell(bits, expectedMethodId);
  if (!shell.ok) return { ok: false, code: shell.code, message: shell.message, header: shell.header };

  const { header, body, storedCrc } = shell.shell;
  let plain = body;
  if (header.encrypted) {
    if (!password) {
      return {
        ok: false,
        code: 'password-required',
        message: 'Сообщение зашифровано: введите пароль.',
        header: { methodId: header.methodId, length: header.length, encrypted: true },
      };
    }
    try {
      plain = await decryptBytes(body, password);
    } catch (error) {
      return {
        ok: false,
        code: 'password',
        message: error instanceof Error ? error.message : 'Не удалось расшифровать.',
        header: { methodId: header.methodId, length: header.length, encrypted: true },
      };
    }
  }

  let message: string;
  try {
    message = new TextDecoder('utf-8', { fatal: true }).decode(plain);
  } catch {
    return {
      ok: false,
      code: 'utf8',
      message: 'Полезная нагрузка не является корректной строкой UTF-8.',
      header,
    };
  }

  return {
    ok: true,
    message,
    encrypted: header.encrypted,
    crc: crc32Hex(storedCrc),
    header,
  };
}

/** Совместимость: контейнеры, созданные до обновления (AP, 8-байтный заголовок). */
export function parseLegacyPayload(bits: number[]): ParseResult {
  if (bits.length < LEGACY_HEADER_BITS) {
    return { ok: false, code: 'short', message: 'Служебный заголовок не помещается.' };
  }
  const magic = bitsToNumber(bits, 0, 16);
  if (magic !== LEGACY_MAGIC) {
    return { ok: false, code: 'no-header', message: 'Маркер APROSH не найден.' };
  }
  const length = bitsToNumber(bits, 16, 16);
  const storedCrc = bitsToNumber(bits, 32, 32);
  const totalBits = LEGACY_HEADER_BITS + length * 8;
  if (bits.length < totalBits) {
    return { ok: false, code: 'truncated', message: 'Данные обрезаны.' };
  }
  const body = bitsToBytes(bits, LEGACY_HEADER_BITS, length * 8);
  if (crc32(body) !== storedCrc) {
    return { ok: false, code: 'crc', message: 'Контрольная сумма не совпала.' };
  }
  let message: string;
  try {
    message = new TextDecoder('utf-8', { fatal: true }).decode(body);
  } catch {
    return { ok: false, code: 'utf8', message: 'Полезная нагрузка не UTF-8.' };
  }
  return {
    ok: true,
    message,
    encrypted: false,
    crc: crc32Hex(storedCrc),
    header: {
      magic,
      version: 1,
      methodId: METHOD_IDS.aprosh,
      flags: 0,
      encrypted: false,
      length,
      crc: storedCrc,
      headerBits: LEGACY_HEADER_BITS,
      totalBits,
    },
  };
}
