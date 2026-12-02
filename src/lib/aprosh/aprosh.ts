import { readAproshDom, readAproshText } from './readDom';
import { escapeHtml, formatPx } from './html';
import { buildAproshDocument } from './document';
import {
  buildPayload,
  parseLegacyPayload,
  parsePayload,
  HEADER_BITS,
  LEGACY_MAGIC,
  METHOD_IDS,
  type ParseResult,
} from './payload';
import { bitsToNumber } from './bits';
import type {
  CapacityInfo,
  DecodeResult,
  EncodeResult,
  MethodMeta,
  TextMethod,
  ValidationResult,
  Visualization,
} from './types';

const ID = METHOD_IDS.aprosh;

export interface AproshSlot {
  index: number;
  char: string;
  value: number;
  bit: 0 | 1;
}

export interface AproshParsed {
  text: string;
  slots: AproshSlot[];
  gaps: number;
  a0: number | null;
  a1: number | null;
  bits: number[];
}

const META: MethodMeta = {
  id: 'aprosh',
  methodId: ID,
  category: 'text',
  status: 'stable',
  name: 'Апрош (межсимвольные интервалы)',
  shortName: 'Апрош',
  summary:
    'Ширина интервала после каждого символа кодирует один бит: a₀ — ноль, a₁ — единица.',
  principle:
    'Текст размечается на отдельные символы. Каждый символ получает собственный inline-стиль letter-spacing: узкий интервал означает 0, широкий — 1. Байты сообщения и служебный заголовок записываются старшим битом вперёд.',
  inputFormats: 'Обычный текст (UTF-8), не менее 90 символов для короткого сообщения',
  outputFormats: 'HTML с inline-стилями letter-spacing',
  capacityHint: '1 бит на символ, то есть 1 байт на 8 символов контейнера',
  limitations: [
    'Копирование через мессенджеры и редакторы, сбрасывающие inline-стили, уничтожает сообщение',
    'Большая разница a₀/a₁ заметна при внимательном взгляде',
    'Один символ — один бит: контейнер должен быть примерно в 8 раз длиннее сообщения в байтах',
  ],
  options: [
    { key: 'bit0', label: 'Интервал для бита 0, px', type: 'number', min: 0, max: 12, step: 0.1 },
    { key: 'bit1', label: 'Интервал для бита 1, px', type: 'number', min: 0.2, max: 20, step: 0.1 },
  ],
  available: true,
  visualization: true,
};

const PX_RE = /^(-?\d*\.?\d+(?:e[-+]?\d+)?)px$/i;

export { readAproshText };

export function readAproshContainer(source: string): AproshParsed | null {
  const parsed = readAproshDom(source);
  if (!parsed) return null;
  const spans = Array.from(parsed.root.querySelectorAll('span'));
  const slots: AproshSlot[] = [];
  const chars: string[] = [];

  for (const span of spans) {
    const char = span.textContent ?? '';
    chars.push(char);
    const raw = span.getAttribute('style') ?? '';
    const spacing = /letter-spacing\s*:\s*([^;]+)/i.exec(raw);
    const match = spacing ? PX_RE.exec(spacing[1].trim()) : null;
    if (!match) continue;
    const value = Number(match[1]);
    if (!Number.isFinite(value)) continue;
    slots.push({ index: slots.length, char, value, bit: 0 });
  }

  const root = parsed.root;
  const rawA0 = root.getAttribute('data-a0');
  const rawA1 = root.getAttribute('data-a1');
  const dataA0 = Number(rawA0 ?? NaN);
  const dataA1 = Number(rawA1 ?? NaN);
  let a0: number | null = Number.isFinite(dataA0) ? dataA0 : null;
  let a1: number | null = Number.isFinite(dataA1) ? dataA1 : null;

  if (slots.length > 0) {
    const values = slots.map((slot) => slot.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    if (a0 === null || a1 === null || a0 === a1) {
      if (min === max) return null;
      a0 = min;
      a1 = max;
    }
    for (const slot of slots) {
      slot.bit = Math.abs(slot.value - a0) <= Math.abs(slot.value - a1) ? 0 : 1;
    }
  }

  return {
    text: chars.join(''),
    slots,
    gaps: slots.length,
    a0,
    a1,
    bits: slots.map((slot) => slot.bit),
  };
}

function renderChars(chars: string[], spacings: (number | null)[]): string {
  const parts: string[] = [];
  for (let i = 0; i < chars.length; i++) {
    const value = spacings[i];
    if (value === null) {
      parts.push(`<span class="sg">${escapeHtml(chars[i])}</span>`);
    } else {
      parts.push(
        `<span class="sg" style="letter-spacing:${formatPx(value)}px">${escapeHtml(chars[i])}</span>`
      );
    }
  }
  return parts.join('');
}

export function buildAproshBundle(
  container: string,
  bit0: number,
  bit1: number,
  bits: number[]
): { fragment: string; document: string; slots: number } {
  const chars = Array.from(container);
  const slots = Math.max(0, chars.length - 1);
  const spacings = chars.map((_, index) =>
    index < bits.length ? (bits[index] ? bit1 : bit0) : null
  );
  const body = renderChars(chars, spacings);
  const attrString = ` data-a0="${formatPx(bit0)}" data-a1="${formatPx(bit1)}"`;
  const fragment = `<div class="apx-root" data-method="aprosh"${attrString}>${body}</div>`;
  const document = buildAproshDocument(body, bit0, bit1);
  return { fragment, document, slots };
}

export function encodeAproshSync(
  container: string,
  _secret: string,
  bit0: number,
  bit1: number,
  bits: number[]
): EncodeResult {
  const chars = Array.from(container);
  const slots = Math.max(0, chars.length - 1);
  if (bits.length > slots) {
    return {
      ok: false,
      code: 'capacity',
      message: `Недостаточно вместимости: нужно ${bits.length} интервалов, доступно ${slots}. Не хватает ${
        bits.length - slots
      } символов.`,
    };
  }
  const { document } = buildAproshBundle(container, bit0, bit1, bits);
  return {
    ok: true,
    methodId: 'aprosh',
    container: document,
    mime: 'text/html;charset=utf-8',
    fileName: 'aprosh-aprosh.html',
    bitsUsed: bits.length,
    payloadBytes: Math.max(0, Math.floor(bits.length / 8) - 11),
    encrypted: false,
    notes: [],
  };
}

export function decodeAproshSync(container: string): ParseResult {
  const parsed = readAproshContainer(container);
  if (!parsed) {
    return {
      ok: false,
      code: 'not-container',
      message: 'Это не контейнер апроша: не найдены символы с индивидуальными интервалами.',
    };
  }
  const bits = parsed.bits;
  if (bits.length >= 16 && bitsToNumber(bits, 0, 16) === LEGACY_MAGIC) {
    return parseLegacyPayload(bits);
  }
  return {
    ok: false,
    code: 'async',
    message: 'Требуется асинхронная проверка.',
  };
}

export const aproshMethod: TextMethod = {
  meta: META,
  defaults: { bit0: 1.2, bit1: 3.6 },

  estimateCapacity(container: string): CapacityInfo {
    const slots = Math.max(0, Array.from(container).length - 1);
    return {
      bits: slots,
      bytes: Math.max(0, Math.floor((slots - HEADER_BITS) / 8)),
      units: slots,
      unitLabel: 'интервалов',
      note: 'Заголовок занимает 88 бит, шифрование добавляет 44 байта.',
    };
  },

  validate(container: string): ValidationResult {
    const slots = Math.max(0, Array.from(container).length - 1);
    if (container.trim().length === 0) {
      return { ok: false, message: 'Контейнер пуст.', warnings: [] };
    }
    if (slots < HEADER_BITS) {
      return {
        ok: false,
        message: `Слишком короткий текст: ${slots} интервалов, для заголовка нужно ${HEADER_BITS}.`,
        warnings: [],
      };
    }
    return { ok: true, message: `Готов к внедрению: ${slots} интервалов.`, warnings: [] };
  },

  async encode({ container, secret, password, options }): Promise<EncodeResult> {
    const bit0 = Number(options.bit0 ?? 1.2);
    const bit1 = Number(options.bit1 ?? 3.6);
    if (!Number.isFinite(bit0) || !Number.isFinite(bit1) || bit0 < 0 || bit1 < 0) {
      return { ok: false, code: 'options', message: 'Некорректные значения апроша.' };
    }
    if (Math.abs(bit1 - bit0) < 0.1) {
      return {
        ok: false,
        code: 'options',
        message: 'Апроши для 0 и 1 должны различаться минимум на 0.1 px.',
      };
    }
    if (secret.length === 0) {
      return { ok: false, code: 'empty-secret', message: 'Введите секретное сообщение.' };
    }
    const payload = await buildPayload(secret, ID, password);
    const result = encodeAproshSync(container, secret, bit0, bit1, payload.bits);
    if (result.ok) {
      result.payloadBytes = payload.payloadBytes;
      result.encrypted = payload.encrypted;
      result.fileName = 'aprosh-container.html';
    }
    return result;
  },

  async decode({ container, password }): Promise<DecodeResult> {
    const parsed = readAproshContainer(container);
    if (!parsed) {
      return {
        ok: false,
        code: 'not-container',
        message: 'Не найден контейнер апроша: нет символов с индивидуальным letter-spacing.',
        notes: [],
      };
    }
    const bits = parsed.bits;
    if (bits.length >= 16 && bitsToNumber(bits, 0, 16) === LEGACY_MAGIC) {
      const legacy = parseLegacyPayload(bits);
      if (!legacy.ok) return { ok: false, code: legacy.code, message: legacy.message, notes: ['Контейнер старого формата APROSH-1.'] };
      return {
        ok: true,
        methodId: 'aprosh',
        message: legacy.message,
        payloadBytes: legacy.header.length,
        encrypted: false,
        crc: legacy.crc,
        headerBits: legacy.header.headerBits,
        notes: ['Контейнер старого формата APROSH-1.'],
      };
    }
    const result = await parsePayload(bits, ID, password);
    if (!result.ok) return { ok: false, code: result.code, message: result.message, notes: [] };
    return {
      ok: true,
      methodId: 'aprosh',
      message: result.message,
      payloadBytes: result.header.length,
      encrypted: result.encrypted,
      crc: result.crc,
      headerBits: result.header.headerBits,
      notes: [],
    };
  },

  visualize(container): Visualization | null {
    const parsed = readAproshContainer(container);
    if (!parsed || parsed.slots.length === 0) return null;
    const segments: Visualization['segments'] = parsed.slots.map((slot) => ({
      text: slot.char,
      bit: slot.bit,
      gap: slot.value,
      kind: 'gap' as const,
    }));
    const tail = Array.from(parsed.text).slice(parsed.slots.length);
    for (const char of tail) segments.push({ text: char, kind: 'plain' });

    return {
      kind: 'text',
      segments,
      a0: parsed.a0 ?? undefined,
      a1: parsed.a1 ?? undefined,
      legend: [
        { bit: 0, label: `бит 0 — ${parsed.a0 !== null ? formatPx(parsed.a0) : '—'} px` },
        { bit: 1, label: `бит 1 — ${parsed.a1 !== null ? formatPx(parsed.a1) : '—'} px` },
      ],
      stats: [
        { label: 'интервалов', value: String(parsed.gaps) },
        { label: 'нулей', value: String(parsed.slots.filter((s) => s.bit === 0).length) },
        { label: 'единиц', value: String(parsed.slots.filter((s) => s.bit === 1).length) },
      ],
      notes: [
        'Маркеры рисуются поверх текста и не меняют кегль, начертание и межстрочный интервал.',
      ],
    };
  },

  readBits(container): number[] | null {
    const parsed = readAproshContainer(container);
    return parsed ? parsed.bits : null;
  },
};
