const HTML_ESCAPE_RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/&/g, '&amp;'],
  [/</g, '&lt;'],
  [/>/g, '&gt;'],
];

const TRUNCATION_MARK = '.';

export function escapeHtml(text: string): string {
  return HTML_ESCAPE_RULES.reduce(
    (escapedText, [pattern, replacement]) => escapedText.replace(pattern, replacement),
    text,
  );
}

export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }
  return text.slice(0, maxLength - TRUNCATION_MARK.length) + TRUNCATION_MARK;
}
