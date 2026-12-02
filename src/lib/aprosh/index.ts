/**
 * Апрош-стеганография: сообщение прячется в ширине межсимвольных интервалов.
 * Фасад с понятным API для страницы «Апрош». Используется общий формат
 * APROSH LAB v2 (заголовок 11 байт: магия, версия, метод, флаги, длина, CRC-32),
 * поэтому контейнеры совместимы с прежней версией приложения.
 */
import { HEADER_BITS, LEGACY_MAGIC, buildPayload, parseLegacyPayload, parsePayload } from './payload';
import { bitsToNumber } from './bits';
import { buildAproshBundle, readAproshContainer } from './aprosh';

export { HEADER_BITS };
export const MIN_BIT0_PX = 0;
export const MAX_BIT0_PX = 12;
export const MIN_BIT1_PX = 0.2;
export const MAX_BIT1_PX = 20;
export const DEFAULT_BIT0_PX = 1.2;
export const DEFAULT_BIT1_PX = 3.6;

export interface SlotInfo {
  index: number;
  char: string;
  spacing: number;
  bit: 0 | 1;
}

export interface ContainerInfo {
  text: string;
  slots: SlotInfo[];
  bit0: number | null;
  bit1: number | null;
}

export interface EncodeSuccess {
  ok: true;
  document: string;
  fragment: string;
  bits: number[];
  slots: number;
  payloadBytes: number;
  encrypted: boolean;
  bit0: number;
  bit1: number;
}

export interface EncodeFailure {
  ok: false;
  message: string;
}

export type EncodeResult = EncodeSuccess | EncodeFailure;

export interface DecodeSuccess {
  ok: true;
  message: string;
  payloadBytes: number;
  crc: string;
  encrypted: boolean;
  container: ContainerInfo;
}

export interface DecodeFailure {
  ok: false;
  message: string;
}

export type DecodeResult = DecodeSuccess | DecodeFailure;

/** Сколько бит помещается в текст: по одному интервалу на каждый символ, кроме последнего. */
export function slotCount(containerText: string): number {
  const chars = Array.from(containerText);
  return Math.max(0, chars.length - 1);
}

/** Свободные байты сообщения с учётом служебного заголовка. */
export function freeBytes(containerText: string): number {
  return Math.max(0, Math.floor((slotCount(containerText) - HEADER_BITS) / 8));
}

export function inspect(containerHtml: string): ContainerInfo | null {
  const parsed = readAproshContainer(containerHtml);
  if (!parsed) return null;
  return {
    text: parsed.text,
    slots: parsed.slots.map((slot) => ({
      index: slot.index,
      char: slot.char,
      spacing: slot.value,
      bit: slot.bit,
    })),
    bit0: parsed.a0,
    bit1: parsed.a1,
  };
}

export function validateOptions(bit0: number, bit1: number): string | null {
  if (!Number.isFinite(bit0) || !Number.isFinite(bit1)) return 'Интервалы должны быть числами.';
  if (bit0 < MIN_BIT0_PX || bit1 < MIN_BIT0_PX) return 'Интервалы не могут быть отрицательными.';
  if (bit0 > MAX_BIT1_PX || bit1 > MAX_BIT1_PX) return 'Максимальный интервал — 20 px.';
  if (Math.abs(bit1 - bit0) < 0.1) return 'Интервалы для 0 и 1 должны различаться минимум на 0.1 px.';
  return null;
}

export async function encode(
  containerText: string,
  secret: string,
  bit0: number,
  bit1: number,
  password?: string,
): Promise<EncodeResult> {
  const text = containerText.trim();
  if (!text) return { ok: false, message: 'Вставьте текст, в котором нужно спрятать сообщение.' };
  if (!secret) return { ok: false, message: 'Введите сообщение, которое нужно спрятать.' };
  const optionError = validateOptions(bit0, bit1);
  if (optionError) return { ok: false, message: optionError };

  let payload;
  try {
    payload = await buildPayload(secret, 1, password);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Сообщение не удалось упаковать.' };
  }

  const capacity = slotCount(text);
  if (payload.bits.length > capacity) {
    const need = payload.bits.length;
    const lack = need - capacity;
    return {
      ok: false,
      message: `Текст коротковат: нужно ${need} интервалов, есть ${capacity}. Добавьте примерно ${lack} символов.`,
    };
  }

  const { document, fragment } = buildAproshBundle(text, bit0, bit1, payload.bits);
  return {
    ok: true,
    document,
    fragment,
    bits: payload.bits,
    slots: capacity,
    payloadBytes: payload.payloadBytes,
    encrypted: payload.encrypted,
    bit0,
    bit1,
  };
}

export async function decode(containerHtml: string, password?: string): Promise<DecodeResult> {
  const info = inspect(containerHtml);
  if (!info) {
    return {
      ok: false,
      message: 'Это не контейнер апроша: не найдены символы с индивидуальными интервалами.',
    };
  }
  const parsed = readAproshContainer(containerHtml);
  if (!parsed) return { ok: false, message: 'Контейнер не распознан.' };

  const bits = parsed.bits;
  const legacy = bits.length >= 16 && bitsToNumber(bits, 0, 16) === LEGACY_MAGIC;
  const result = legacy ? parseLegacyPayload(bits) : await parsePayload(bits, 1, password);

  if (!result.ok) return { ok: false, message: result.message };
  return {
    ok: true,
    message: result.message,
    payloadBytes: result.header.length,
    crc: result.crc,
    encrypted: result.encrypted,
    container: info,
  };
}
