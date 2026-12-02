import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { Eye, Lock, RotateCcw, ScrollText } from 'lucide-react';

const CARD_TEXT = 'Встреча в 19:00';
const CARD_SECRET = 'K-26';
const GAP_LEVELS = [0, 0.02, 0.04, 0.06];
const BITS = ['00', '01', '10', '11'];
const GAP_PX = 16;

/**
 * Карточка-сцена: при прокрутке зазор между буквами раскрывается,
 * слои уходят в глубину, а в конце проступает вид со стороны декодера.
 * Мышь не нужна — колесо и палец дают одинаковый результат.
 */
export const ScrollSecretCard: React.FC = () => {
  const reduceMotion = useReducedMotion();
  const sceneRef = useRef<HTMLDivElement>(null);
  const [manualSide, setManualSide] = useState(false);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);

  const { scrollYProgress } = useScroll({
    target: sceneRef,
    offset: ['start 0.82', 'start 0.25'],
  });
  const smooth = useSpring(scrollYProgress, { stiffness: 120, damping: 26, restDelta: 0.001 });
  const progress = reduceMotion ? scrollYProgress : smooth;

  const spread = useTransform(progress, [0, 0.62], [0, 1]);
  const decodedHue = useTransform(progress, [0.35, 0.75], [0.55, 1]);
  const backOpacity = useTransform(progress, [0.9, 1], [0, 1]);
  const backHit = useTransform(progress, (v: number) => (v > 0.97 ? 'auto' : 'none'));
    const hintOpacity = useTransform(progress, [0, 0.18], [1, 0]);

  const backZ = useTransform(progress, [0, 1], [-30, -6]);
  const cardZ = useTransform(progress, [0, 1], [0, 18]);
  const shadowZ = useTransform(progress, [0, 1], [-14, 12]);
  const tiltX = useTransform(pointerY, [-0.5, 0.5], [3, -3]);
  const tiltY = useTransform(pointerX, [-0.5, 0.5], [-5, 5]);

  const glyphs = useMemo(() => Array.from(CARD_TEXT), []);

  const handleMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (reduceMotion) return;
      const rect = event.currentTarget.getBoundingClientRect();
      pointerX.set((event.clientX - rect.left) / rect.width - 0.5);
      pointerY.set((event.clientY - rect.top) / rect.height - 0.5);
    },
    [pointerX, pointerY, reduceMotion],
  );

  const handleLeave = useCallback(() => {
    pointerX.set(0);
    pointerY.set(0);
  }, [pointerX, pointerY]);

  return (
    <div ref={sceneRef} className="relative w-full max-w-[480px] mx-auto">
      <div aria-hidden className="absolute -inset-6 rounded-[36px] bg-[#8BF58D]/10 blur-3xl pointer-events-none" />

      <div className="relative [perspective:1200px]">
        <motion.div
          className="relative [transform-style:preserve-3d]"
          onPointerMove={handleMove}
          onPointerLeave={handleLeave}
          {...(reduceMotion ? {} : { rotateX: tiltX, rotateY: tiltY })}
        >
          <div className="relative h-[420px] sm:h-[440px]">
            {manualSide ? (
              <div className="absolute inset-0 rounded-3xl border border-[#8BF58D]/25 bg-[#0B0F12] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.85)] p-6 sm:p-7 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-mono uppercase tracking-[0.22em] text-[#8BF58D]">
                    так видит декодер
                  </span>
                  <Eye className="w-4 h-4 text-[#8BF58D]" />
                </div>
                <p className="font-display text-3xl sm:text-[34px] leading-[1.4] text-[#F5F7F5]">
                  {CARD_TEXT}
                </p>
                <div className="flex flex-wrap gap-1">
                  {BITS.map((bits, level) => (
                    <span
                      key={bits}
                      className="rounded-md border border-[#8BF58D]/25 bg-[#8BF58D]/[0.07] px-1.5 py-0.5 font-mono text-[9px] tabular-nums text-[#8BF58D]"
                    >
                      {bits} · {GAP_LEVELS[level].toFixed(2)}em
                    </span>
                  ))}
                </div>
                <div className="rounded-xl border border-[#8BF58D]/20 bg-[#8BF58D]/[0.07] px-3 py-2 flex items-center justify-between">
                  <span className="font-mono text-[10px] text-[#92999F]">сообщение · CRC16 ✓</span>
                  <span className="text-xs font-semibold text-[#8BF58D]">«{CARD_SECRET}»</span>
                </div>
              </div>
            ) : (
              <>
                <motion.div
                  aria-hidden
                  className="absolute inset-0 rounded-3xl border border-white/[0.1] bg-[#0B0F12]"
                  style={reduceMotion ? undefined : { translateZ: backZ }}
                />
                <motion.div
                  className="absolute inset-0 rounded-3xl border border-white/[0.12] bg-gradient-to-br from-[#1C2229]/96 to-[#12161B]/98 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.85)] p-6 sm:p-7 flex flex-col"
                  style={reduceMotion ? undefined : { translateZ: cardZ }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-mono uppercase tracking-[0.22em] text-[#62686F]">
                      так видит человек
                    </span>
                    <Eye className="w-4 h-4 text-[#62686F]" />
                  </div>

                  <div className="relative mt-7">
                    <motion.div
                      aria-hidden
                      className="absolute -left-2 -right-2 -bottom-2 h-12 rounded-2xl bg-[#8BF58D]/[0.06] blur-xl"
                      style={reduceMotion ? undefined : { translateZ: shadowZ }}
                    />
                    <div
                      className="relative flex flex-nowrap items-end whitespace-nowrap font-display text-[20px] sm:text-[23px] leading-[1.5] text-[#F5F7F5]"
                      aria-label={CARD_TEXT}
                    >
                      {glyphs.map((char, idx) => (
                        <span key={idx} className="inline-flex items-end">
                          <span className="whitespace-pre">{char === ' ' ? '\u00A0' : char}</span>
                          {idx < glyphs.length - 1 && (
                            <motion.span
                              className="mx-0.5 flex flex-col justify-end self-stretch"
                              style={
                                reduceMotion
                                  ? { width: 6 }
                                  : { width: useTransform(spread, [0, 1], [3, 9]) }
                              }
                            >
                              <span className="h-4 w-px bg-white/15" />
                              <motion.span
                                aria-hidden
                                className="h-px bg-[#8BF58D] shadow-[0_0_6px_rgba(139,245,141,0.8)]"
                                style={
                                  reduceMotion
                                    ? undefined
                                    : {
                                        width: useTransform(spread, [0, 1], [0, 16]),
                                        opacity: spread,
                                      }
                                }
                              />
                            </motion.span>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>

                  <motion.div
                    className="mt-5 mb-2 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.16em] text-[#62686F]"
                    style={reduceMotion ? undefined : { opacity: hintOpacity }}
                  >
                    <ScrollText className="w-3 h-3" />
                    прокрутка раскрывает зазоры
                  </motion.div>

                  <div className="mt-auto flex flex-col gap-2">
                    <div className="flex flex-wrap gap-1">
                      {BITS.map((bits, level) => (
                        <span
                          key={bits}
                          className="rounded-md border border-white/[0.08] bg-[#12161B] px-1.5 py-0.5 font-mono text-[9px] tabular-nums"
                        >
                          <span className="text-[#8BF58D]">{bits}</span>
                          <span className="text-[#62686F]"> · {GAP_LEVELS[level].toFixed(2)}em</span>
                        </span>
                      ))}
                    </div>

                    <div className="flex items-end gap-1">
                      {GAP_LEVELS.map((level, i) => (
                        <motion.span
                          key={i}
                          className="w-4 rounded-t-sm bg-[#8BF58D]/80"
                          style={
                            reduceMotion
                              ? { height: 6 + level * GAP_PX * 20 }
                              : {
                                  height: useTransform(spread, [0, 1], [5, 6 + level * GAP_PX * 20]),
                                  opacity: useTransform(spread, [0, 1], [0.4, 1]),
                                }
                          }
                        />
                      ))}
                      <span className="ml-1 self-end font-mono text-[9px] text-[#62686F]">
                        4 уровня · 2 бита
                      </span>
                    </div>

                    <div className="rounded-xl border border-[#8BF58D]/20 bg-[#8BF58D]/[0.07] px-3 py-2 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-mono text-[10px] text-[#92999F]">
                        <Lock className="w-3 h-3 text-[#8BF58D]" />
                        скрыто
                      </span>
                      <motion.span
                        className="text-xs font-semibold text-[#8BF58D]"
                        style={reduceMotion ? undefined : { opacity: decodedHue }}
                      >
                        «{CARD_SECRET}»
                      </motion.span>
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 rounded-3xl border border-[#8BF58D]/25 bg-[#0B0F12] p-6 sm:p-7 flex flex-col justify-between"
                  style={reduceMotion ? { opacity: backOpacity } : { opacity: backOpacity, translateZ: backZ, pointerEvents: backHit as any }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-mono uppercase tracking-[0.22em] text-[#8BF58D]">
                      так видит декодер
                    </span>
                    <Eye className="w-4 h-4 text-[#8BF58D]" />
                  </div>
                  <div>
                    <p className="font-display text-3xl sm:text-[34px] leading-[1.4] text-[#F5F7F5]">
                      {CARD_TEXT}
                    </p>
                    <p className="mt-1 font-mono text-[10px] text-[#62686F]">зазоры прочитаны · CRC16 ✓</p>
                  </div>
                  <div className="rounded-xl border border-[#8BF58D]/20 bg-[#8BF58D]/[0.07] px-3 py-2 flex items-center justify-between">
                    <span className="font-mono text-[10px] text-[#92999F]">сообщение</span>
                    <motion.span
                      className="text-xs font-semibold text-[#8BF58D]"
                      style={reduceMotion ? undefined : { opacity: decodedHue }}
                    >
                      «{CARD_SECRET}»
                    </motion.span>
                  </div>
                </motion.div>
              </>
            )}
          </div>
        </motion.div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.18em] text-[#62686F]">
        <span className="flex items-center gap-1.5">
          <ScrollText className="w-3 h-3" />
          {manualSide ? 'внутренняя сторона' : 'сцена следует за прокруткой'}
        </span>
        <button
          type="button"
          onClick={() => setManualSide((prev) => !prev)}
          className="flex items-center gap-1.5 cursor-pointer transition-colors hover:text-[#8BF58D] focus-visible:text-[#8BF58D] focus-visible:outline-none"
          aria-pressed={manualSide}
        >
          <RotateCcw className="w-3 h-3" />
          {manualSide ? 'к сцене' : 'внутрь'}
        </button>
      </div>
    </div>
  );
};

export default ScrollSecretCard;
