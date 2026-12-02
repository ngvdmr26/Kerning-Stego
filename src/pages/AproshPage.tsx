import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  AlertCircle,
  Copy,
  Download,
  Lock,
  ScanSearch,
  Upload,
} from 'lucide-react';
import { motion } from 'framer-motion';
import * as aprosh from '../lib/aprosh';
import { readAproshText } from '../lib/aprosh/readDom';

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const SAMPLE_TEXT =
  'Информационная безопасность — это состояние защищённости информации, при котором обеспечиваются её конфиденциальность, целостность и доступность. Защита данных требует комплексного подхода: организационных мер, контроля доступа и внимания к деталям, которые на первый взгляд кажутся незначительными.';

interface EncodeOutput {
  document: string;
  fragment: string;
  payloadBytes: number;
  encrypted: boolean;
  bit0: number;
  bit1: number;
}

export const AproshPage: React.FC = () => {
  const [mode, setMode] = useState<'encode' | 'decode'>('encode');

  const [cover, setCover] = useState(SAMPLE_TEXT);
  const [secret, setSecret] = useState('Встреча в 19:00');
  const [password, setPassword] = useState('');
  const [bit0, setBit0] = useState(aprosh.DEFAULT_BIT0_PX);
  const [bit1, setBit1] = useState(aprosh.DEFAULT_BIT1_PX);
  const [output, setOutput] = useState<EncodeOutput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const [input, setInput] = useState('');
  const [decoded, setDecoded] = useState<string | null>(null);
  const [decodeError, setDecodeError] = useState<string | null>(null);

  const capacity = useMemo(() => aprosh.slotCount(cover), [cover]);
  const free = useMemo(() => aprosh.freeBytes(cover), [cover]);
  const needed = useMemo(() => {
    const bytes = new TextEncoder().encode(secret).length;
    return bytes === 0 ? 0 : aprosh.HEADER_BITS + bytes * 8;
  }, [secret]);
  const fits = needed <= capacity;

  const runEncode = async () => {
    setBusy(true);
    setError(null);
    const result = await aprosh.encode(cover, secret, bit0, bit1, password || undefined);
    setBusy(false);
    if (!result.ok) {
      setOutput(null);
      setError(result.message);
      return;
    }
    setOutput({
      document: result.document,
      fragment: result.fragment,
      payloadBytes: result.payloadBytes,
      encrypted: result.encrypted,
      bit0: result.bit0,
      bit1: result.bit1,
    });
  };

  const runDecode = async () => {
    setBusy(true);
    setDecodeError(null);
    setDecoded(null);
    const result = await aprosh.decode(input, password || undefined);
    setBusy(false);
    if (!result.ok) {
      setDecodeError(result.message);
      return;
    }
    setDecoded(result.message);
  };

  const copyContainer = async () => {
    if (!output) return;
    await navigator.clipboard.writeText(output.fragment);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const downloadContainer = () => {
    if (!output) return;
    const blob = new Blob([output.document], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'aprosh-container.html';
    link.click();
    URL.revokeObjectURL(url);
  };

  const loadFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    setInput(text);
  };



  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE }}
      >
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#8BF58D]/25 bg-[#8BF58D]/[0.07] text-[9px] sm:text-[10px] font-mono uppercase tracking-[0.18em] text-[#8BF58D] mb-4">
          <span className="w-1.5 h-1.5 rounded-full bg-[#8BF58D] animate-pulse" />
          апрош · межсимвольные интервалы
        </div>
        <h1 className="font-display text-2xl sm:text-4xl text-[#F5F7F5] leading-tight mb-2">
          Сообщение в ширине интервалов
        </h1>
        <p className="text-[#92999F] text-sm max-w-2xl leading-relaxed">
          Один интервал после символа несёт один бит. Получатель вставляет контейнер обратно —
          и читает сообщение, проверив контрольную сумму.
        </p>
      </motion.div>

      <div className="mt-6 flex gap-1 p-1 rounded-full bg-[#12161B] border border-white/[0.08] w-fit">
        {[
          { id: 'encode', label: 'Спрятать', icon: Lock },
          { id: 'decode', label: 'Извлечь', icon: ScanSearch },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id as 'encode' | 'decode')}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm transition-colors cursor-pointer ${
                active ? 'bg-[#8BF58D] text-[#080B0D] font-semibold' : 'text-[#92999F] hover:text-[#F5F7F5]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {mode === 'encode' ? (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          <section className="glass-card rounded-2xl p-4 sm:p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-base sm:text-lg text-[#F5F7F5]">Текст-носитель</h2>
              <span className="font-mono text-[10px] text-[#62686F]">
                {capacity} интервалов · {free} Б свободно
              </span>
            </div>
            <textarea
              value={cover}
              onChange={(e) => setCover(e.target.value)}
              rows={9}
              className="w-full rounded-xl bg-[#0B0F12] border border-white/[0.08] p-3 text-[13px] leading-relaxed text-[#F5F7F5] outline-none focus:border-[#8BF58D]/40 resize-y"
              placeholder="Обычный текст, в котором спрячется сообщение"
            />

            <h2 className="font-display text-base text-[#F5F7F5] mt-5 mb-2">Сообщение</h2>
            <textarea
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              rows={3}
              className="w-full rounded-xl bg-[#0B0F12] border border-white/[0.08] p-3 text-[13px] leading-relaxed text-[#F5F7F5] outline-none focus:border-[#8BF58D]/40 resize-y"
              placeholder="Что спрятать"
            />

            <div className="mt-4 grid grid-cols-3 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#62686F]">
                  интервал для 0
                </span>
                <input
                  type="number"
                  step={0.1}
                  min={0}
                  max={12}
                  value={bit0}
                  onChange={(e) => setBit0(Number(e.target.value))}
                  className="rounded-lg bg-[#0B0F12] border border-white/[0.08] px-2.5 py-2 text-sm text-[#F5F7F5] outline-none focus:border-[#8BF58D]/40"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#62686F]">
                  интервал для 1
                </span>
                <input
                  type="number"
                  step={0.1}
                  min={0.2}
                  max={20}
                  value={bit1}
                  onChange={(e) => setBit1(Number(e.target.value))}
                  className="rounded-lg bg-[#0B0F12] border border-white/[0.08] px-2.5 py-2 text-sm text-[#F5F7F5] outline-none focus:border-[#8BF58D]/40"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#62686F]">
                  пароль (не обязательно)
                </span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="rounded-lg bg-[#0B0F12] border border-white/[0.08] px-2.5 py-2 text-sm text-[#F5F7F5] outline-none focus:border-[#8BF58D]/40"
                />
              </label>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={runEncode}
                disabled={busy || !fits}
                className="flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-[#8BF58D] text-[#080B0D] hover:bg-[#A4FBA6] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Спрятать сообщение
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className={`font-mono text-[10px] ${fits ? 'text-[#62686F]' : 'text-[#EB9109]'}`}>
                {fits
                  ? `займёт ${needed} из ${capacity} интервалов`
                  : `не хватает ${Math.max(0, needed - capacity)} интервалов — увеличьте текст`}
              </span>
            </div>
            {error && (
              <p className="mt-3 flex items-start gap-1.5 text-[11px] text-[#EB9109]">
                <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                {error}
              </p>
            )}
          </section>

          <section className="glass-card rounded-2xl p-4 sm:p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-base sm:text-lg text-[#F5F7F5]">Что получится</h2>
              {output && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={copyContainer}
                    className="flex items-center gap-1.5 text-[11px] text-[#92999F] hover:text-[#8BF58D] transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'скопировано' : 'копировать'}
                  </button>
                  <button
                    type="button"
                    onClick={downloadContainer}
                    className="flex items-center gap-1.5 text-[11px] text-[#92999F] hover:text-[#8BF58D] transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    HTML
                  </button>
                </div>
              )}
            </div>

            {output ? (
              <>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#62686F] mb-2">
                  так выглядит контейнер
                </p>
                <div className="rounded-xl bg-[#0B0F12] border border-white/[0.08] p-3 text-[14px] leading-[1.9] text-[#F5F7F5] whitespace-pre-wrap max-h-52 overflow-auto">
                  {readAproshText(output.fragment)}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setInput(output.fragment);
                    setMode('decode');
                  }}
                  className="mt-2 flex items-center gap-1.5 text-[11px] text-[#8BF58D] hover:text-[#A4FBA6] transition-colors cursor-pointer"
                >
                  <ScanSearch className="w-3.5 h-3.5" />
                  проверить: извлечь это сообщение
                </button>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <div className="rounded-lg border border-white/[0.08] bg-[#12161B] px-2.5 py-2">
                    <div className="font-mono text-[10px] text-[#62686F]">сообщение</div>
                    <div className="text-sm text-[#F5F7F5]">{output.payloadBytes} Б</div>
                  </div>
                  <div className="rounded-lg border border-white/[0.08] bg-[#12161B] px-2.5 py-2">
                    <div className="font-mono text-[10px] text-[#62686F]">интервалы</div>
                    <div className="text-sm text-[#F5F7F5]">
                      {output.bit0.toFixed(1)} / {output.bit1.toFixed(1)} px
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/[0.08] bg-[#12161B] px-2.5 py-2">
                    <div className="font-mono text-[10px] text-[#62686F]">защита</div>
                    <div className="text-sm text-[#8BF58D]">CRC-32</div>
                  </div>
                </div>
                <p className="mt-3 flex items-center gap-1.5 text-[10px] text-[#62686F]">
                  <CheckCircle2 className="w-3 h-3 text-[#8BF58D]" />
                  Скопируйте фрагмент в свой HTML-документ или скачайте готовый файл.
                </p>
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-white/[0.1] p-6 text-center text-[12px] text-[#62686F]">
                Здесь появится текст с интервалами. Глазу разница почти незаметна, декодер
                прочитает её точно.
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          <section className="glass-card rounded-2xl p-4 sm:p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-base sm:text-lg text-[#F5F7F5]">Контейнер</h2>
              <label className="flex items-center gap-1.5 text-[11px] text-[#92999F] hover:text-[#8BF58D] transition-colors cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                из файла
                <input
                  type="file"
                  accept=".html,.htm,.txt"
                  className="hidden"
                  onChange={(e) => loadFile(e.target.files?.[0])}
                />
              </label>
            </div>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={12}
              className="w-full rounded-xl bg-[#0B0F12] border border-white/[0.08] p-3 font-mono text-[11px] leading-relaxed text-[#F5F7F5] outline-none focus:border-[#8BF58D]/40 resize-y"
              placeholder="Вставьте фрагмент с letter-spacing или HTML-документ целиком"
            />
            <div className="mt-4 flex items-center gap-2">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Пароль, если есть"
                className="flex-1 rounded-lg bg-[#0B0F12] border border-white/[0.08] px-2.5 py-2 text-sm text-[#F5F7F5] outline-none focus:border-[#8BF58D]/40"
              />
              <button
                type="button"
                onClick={runDecode}
                disabled={busy || !input.trim()}
                className="flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-[#8BF58D] text-[#080B0D] hover:bg-[#A4FBA6] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Извлечь
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            {decodeError && (
              <p className="mt-3 flex items-start gap-1.5 text-[11px] text-[#EB9109]">
                <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                {decodeError}
              </p>
            )}
          </section>

          <section className="glass-card rounded-2xl p-4 sm:p-6">
            <h2 className="font-display text-base sm:text-lg text-[#F5F7F5] mb-3">Сообщение</h2>
            {decoded !== null ? (
              <>
                <div className="rounded-xl border border-[#8BF58D]/25 bg-[#8BF58D]/[0.07] p-4">
                  <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8BF58D] mb-1.5">
                    прочитано · CRC-32 верна
                  </div>
                  <p className="text-[#F5F7F5] text-sm leading-relaxed whitespace-pre-wrap break-words">
                    {decoded}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(decoded)}
                  className="mt-3 flex items-center gap-1.5 text-[11px] text-[#92999F] hover:text-[#8BF58D] transition-colors cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  копировать
                </button>
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-white/[0.1] p-6 text-center text-[12px] text-[#62686F]">
                Вставьте контейнер слева — здесь появится спрятанный текст.
              </div>
            )}
          </section>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { title: 'Как это работает', text: 'Каждый символ получает свой интервал: узкий — 0, широкий — 1.' },
          { title: 'Что не выживет', text: 'Копирование с потерей стилей убирает интервалы — передавайте HTML-файл.' },
          { title: 'Контроль', text: 'Заголовок хранит длину и CRC-32: повреждённый контейнер распознаётся сразу.' },
        ].map((item, index) => (
          <motion.div
            key={item.title}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: index * 0.06, ease: EASE }}
            className="glass-card rounded-2xl p-4"
          >
            <div className="font-semibold text-[13px] text-[#F5F7F5] mb-1">{item.title}</div>
            <p className="text-[11px] leading-relaxed text-[#92999F]">{item.text}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
};
