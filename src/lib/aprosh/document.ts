import { escapeHtml, formatPx } from './html';

/**
 * Самодостаточный HTML-контейнер: вёрстка сохранена в том же минималистичном
 * виде, что и раньше, чтобы старые контейнеры открывались без изменений.
 */
export function buildAproshDocument(body: string, bit0: number, bit1: number): string {
  return `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kerning Stego · контейнер апроша</title>
<meta name="generator" content="Kerning Stego">
<style>
  html, body { margin: 0; padding: 0; background: #0b0c12; }
  body {
    padding: 48px 24px;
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
  @media (max-width: 620px) {
    body { padding: 20px 12px; }
    .apx-root { font-size: 17px; padding: 20px 18px; line-height: 1.85; }
  }
</style>
</head>
<body>
<div class="apx-wrap">
<div class="apx-root" data-method="aprosh" data-a0="${formatPx(bit0)}" data-a1="${formatPx(bit1)}">${body}</div>
</div>
</body>
</html>
`;
}

export { escapeHtml };
