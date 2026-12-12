export type ReceiptLine =
  | { t: 'title'; text: string }
  | { t: 'center'; text: string }
  | { t: 'text'; text: string }
  | { t: 'row'; label: string; value: string; bold?: boolean }
  | { t: 'item'; name: string; detail: string; value: string }
  | { t: 'rule' }

const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export function receiptHtml(lines: ReceiptLine[]) {
  const out: string[] = []
  let rows: string[] = []
  const flush = () => {
    if (rows.length) out.push(`<table>${rows.join('')}</table>`)
    rows = []
  }
  for (const l of lines) {
    if (l.t === 'row') rows.push(`<tr${l.bold ? ' class="b"' : ''}><td>${esc(l.label)}</td><td>${esc(l.value)}</td></tr>`)
    else if (l.t === 'item') rows.push(`<tr><td>${esc(l.name)}<br>${esc(l.detail)}</td><td>${esc(l.value)}</td></tr>`)
    else {
      flush()
      if (l.t === 'title') out.push(`<h1>${esc(l.text)}</h1>`)
      else if (l.t === 'center') out.push(`<p class="c">${esc(l.text)}</p>`)
      else if (l.t === 'text') out.push(`<p>${esc(l.text)}</p>`)
      else out.push('<hr>')
    }
  }
  flush()
  return out.join('\n')
}
