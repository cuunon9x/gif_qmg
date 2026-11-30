// Parse the product description typed in the admin textarea.
//
// Admin format: one spec per line. Bullet lines start with "- " (also
// accepts "• ", "* ", "– " or "+ "). An unbulleted first line is the
// section heading, e.g. "Thông tin kỹ thuật nổi bật", followed by bullets:
//
//   Thông tin kỹ thuật nổi bật
//   - Model: PANASONIC
//   - Công suất làm lạnh: 9.040 BTU
//
// Returns:
//   { mode: 'paragraph', text }              — single line of prose
//   { mode: 'list', heading, items }         — heading (or null) + bullets
//   { mode: 'paragraphs', paragraphs }       — several plain lines, no bullets
//   null                                     — empty description
const BULLET_RE = /^[-•*–+]\s+/

export function parseDescription(text) {
  if (!text || typeof text !== 'string') return null
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length === 0) return null
  if (lines.length === 1) {
    return { mode: 'paragraph', text: lines[0].replace(BULLET_RE, '') }
  }
  const bulleted = lines.filter((l) => BULLET_RE.test(l)).length
  const firstBulleted = BULLET_RE.test(lines[0])
  if (bulleted >= 2 || (bulleted === lines.length - 1 && !firstBulleted)) {
    const clean = lines.map((l) => l.replace(BULLET_RE, ''))
    if (!firstBulleted && bulleted > 0) {
      return { mode: 'list', heading: clean[0], items: clean.slice(1) }
    }
    return { mode: 'list', heading: null, items: clean }
  }
  return { mode: 'paragraphs', paragraphs: lines }
}
