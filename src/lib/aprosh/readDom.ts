export interface AproshDom {
  /** Видимый текст контейнера целиком. */
  text: string;
  /** Элемент, в котором ищутся символы с inline-стилями. */
  root: {
    querySelectorAll: (selector: 'span') => ArrayLike<{
      textContent: string | null;
      getAttribute: (name: string) => string | null;
      hasAttribute: (name: string) => boolean;
    }>;
    getAttribute: (name: string) => string | null;
  };
}

const SPAN_OPEN = /<span\b([^>]*)>/gi;

function decodeEntities(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, '\u00A0')
    .replace(/&amp;/g, '&');
}

function letterSpacingFromStyle(attrs: string): string | null {
  const style = /\bstyle\s*=\s*"([^"]*)"/i.exec(attrs) ?? /\bstyle\s*=\s*'([^']*)'/i.exec(attrs);
  if (!style) return null;
  const spacing = /(?:^|;)\s*letter-spacing\s*:\s*([^;]+)/i.exec(style[1]);
  return spacing ? spacing[1].trim() : null;
}

/**
 * Разбирает контейнер апроша из строки без DOM — работает одинаково
 * в браузере и в тестах. Возвращает текст и «корневой» элемент,
 * у которого можно спросить атрибуты и дочерние span.
 */
export function readAproshDom(source: string): AproshDom | null {
  const rootMatch = /<div\b([^>]*\bclass\s*=\s*"[^"]*\bapx-root\b[^"]*"[^>]*)>/i.exec(source);
  const containerSource = rootMatch ? source.slice(rootMatch.index) : source;
  if (!/<span\b/i.test(containerSource)) return null;

  const attrsOfRoot = rootMatch ? rootMatch[1] : '';
  const rootAttrs: Record<string, string> = {};
  const attrRe = /([\w-:]+)\s*=\s*"([^"]*)"/g;
  let attrMatch: RegExpExecArray | null;
  while ((attrMatch = attrRe.exec(attrsOfRoot)) !== null) {
    rootAttrs[attrMatch[1].toLowerCase()] = decodeEntities(attrMatch[2]);
  }

  const item = (attrs: string, text: string) => ({
    textContent: text,
    getAttribute: (name: string) => {
      const found = new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, 'i').exec(attrs);
      return found ? decodeEntities(found[1]) : null;
    },
    hasAttribute: (name: string) => new RegExp(`\\b${name}\\s*[=/>]`, 'i').test(attrs),
  });

  const items: ReturnType<typeof item>[] = [];
  const allSpans: string[] = [];
  let match: RegExpExecArray | null;
  SPAN_OPEN.lastIndex = 0;
  while ((match = SPAN_OPEN.exec(containerSource)) !== null) {
    const attrs = match[1];
    const openEnd = match.index + match[0].length;
    const close = containerSource.indexOf('</span>', openEnd);
    const inner = close === -1 ? '' : containerSource.slice(openEnd, close);
    const text = decodeEntities(inner.replace(/<[^>]*>/g, ''));
    allSpans.push(text);
    if (letterSpacingFromStyle(attrs)) items.push(item(attrs, text));
  }

  const root = {
    querySelectorAll: (_: 'span') => items,
    getAttribute: (name: string) => rootAttrs[name.toLowerCase()] ?? null,
  };

  return { text: allSpans.join(''), root };
}

/** Видимый текст контейнера без разбора интервалов. */
export function readAproshText(source: string): string {
  return readAproshDom(source)?.text ?? '';
}
