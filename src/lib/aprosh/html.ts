export const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const formatPx = (value: number): string => {
  const fixed = value.toFixed(2);
  const trimmed = fixed.includes('.')
    ? fixed.replace(/0+$/, '').replace(/\.$/, '')
    : fixed;
  return trimmed === '' || trimmed === '-' ? '0' : trimmed;
};

export interface HtmlOptions {
  method: string;
  body: string;
  attrs?: Record<string, string>;
  title?: string;
}

/**
 * Самодостаточный HTML-контейнер: сохраняет пробелы, переносы и
 * inline-стили интервалов. Единственный визуальный стиль — читаемая колонка.
 */
export function buildHtmlDocument({ method, body, attrs = {}, title }: HtmlOptions): string {
  const attrString = Object.entries(attrs)
    .map(([key, value]) => ` ${key}="${value.replace(/"/g, '&quot;')}"`)
    .join('');
  return `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title ?? 'APROSH LAB · контейнер')}</title>
<meta name="generator" content="APROSH STEGO LAB">
<style>
  :root { color-scheme: dark; }
  html, body { margin: 0; padding: 0; background: #0b0c12; }
  body {
    padding: 48px 24px;
    color: #e7e8ef;
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
  }
  .apx-wrap { max-width: 780px; margin: 0 auto; }
  .apx-root {
    white-space: pre-wrap;
    overflow-wrap: break-word;
    word-break: normal;
    letter-spacing: 0;
    font-family: Georgia, "Times New Roman", serif;
    font-size: 19px;
    line-height: 1.9;
    color: #e9eaf2;
    background: #11131b;
    border: 1px solid #242734;
    border-radius: 16px;
    padding: 32px 36px;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.35);
  }
  .apx-root .sg, .apx-root .ws { letter-spacing: inherit; }
  @media (max-width: 620px) {
    body { padding: 20px 12px; }
    .apx-root { font-size: 17px; padding: 20px 18px; line-height: 1.85; }
  }
</style>
</head>
<body>
<div class="apx-wrap">
<div class="apx-root" data-method="${escapeHtml(method)}"${attrString}>${body}</div>
</div>
</body>
</html>
`;
}
