import { fingerprint } from './ledger'
import { DATE_FORMATS, type DateFormat, type ImportTemplateOptions, type ParsedRow, type RowError } from './personal-types'

/** UTF-8 when the bytes are valid UTF-8 (BOM stripped), else Windows-1252, what Italian banks export. */
export function decodeCsv(bytes: Uint8Array): { text: string, encoding: 'utf-8' | 'windows-1252' } {
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), encoding: 'utf-8' }
  } catch {
    return { text: new TextDecoder('windows-1252').decode(bytes), encoding: 'windows-1252' }
  }
}

// RFC 4180 records with the 1-based file line each starts on; blank lines are skipped.
function records(text: string, delimiter: ',' | ';'): { line: number, cells: string[] }[] {
  const out: { line: number, cells: string[] }[] = []
  let cells: string[] = []
  let field = ''
  let quoted = false
  let touched = false // the record has a delimiter or a quoted field, so it is not a blank line
  let line = 1
  let start = 1
  const endRecord = () => {
    cells.push(field)
    if (touched || field !== '') out.push({ line: start, cells })
    cells = []
    field = ''
    touched = false
  }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++ }
      else if (ch === '"') quoted = false
      else { field += ch; if (ch === '\n') line++ }
    } else if (ch === '"') { quoted = true; touched = true }
    else if (ch === delimiter) { cells.push(field); field = ''; touched = true }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      endRecord()
      start = ++line
    } else field += ch
  }
  if (touched || field !== '') endRecord()
  return out
}

export const parseCsv = (text: string, delimiter: ',' | ';') => records(text, delimiter).map(r => r.cells)

/**
 * Bank amount as signed integer cents, or null. Accepts a leading `-`/`+` or a trailing `-`, `€`, and grouping
 * of thousands with the separator that is not the decimal one (`format` names the decimal separator).
 * Unlike `parseMoney` the decimal separator is known, so `12,505` with `comma` is 3 decimals, not twelve thousand.
 */
export function parseSignedAmount(raw: string, format: 'comma' | 'dot'): number | null {
  const m = /^([+-]?)(.+?)(-?)$/.exec(raw.replace(/[\s€]/g, ''))
  if (!m || (m[1] && m[3])) return null
  const [dec, group] = format === 'comma' ? [',', '\\.'] : ['.', ',']
  const n = new RegExp(`^(\\d+|[1-9]\\d{0,2}(?:${group}\\d{3})+)(?:\\${dec}(\\d{1,2}))?$`).exec(m[2]!)
  if (!n) return null
  const cents = Number(n[1]!.replace(/[.,]/g, '')) * 100 + Number((n[2] ?? '').padEnd(2, '0'))
  if (!Number.isSafeInteger(cents)) return null
  return (m[1] === '-' || m[3] ? -cents : cents) || 0
}

const datePatterns: Record<DateFormat, [RegExp, 'dmy' | 'ymd' | 'mdy']> = {
  'DD/MM/YYYY': [/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/, 'dmy'],
  'DD-MM-YYYY': [/^(\d{1,2})-(\d{1,2})-(\d{4})$/, 'dmy'],
  'DD.MM.YYYY': [/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/, 'dmy'],
  'YYYY-MM-DD': [/^(\d{4})-(\d{1,2})-(\d{1,2})$/, 'ymd'],
  'MM/DD/YYYY': [/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/, 'mdy'],
  'DD/MM/YY': [/^(\d{1,2})\/(\d{1,2})\/(\d{2})$/, 'dmy']
}

/** `YYYY-MM-DD`, or null when the text is not a real calendar date in that format. Two-digit years are 20YY. */
export function parseDate(raw: string, format: DateFormat): string | null {
  const [re, order] = datePatterns[format]
  const m = re.exec(raw.trim())
  if (!m) return null
  const [a, b, c] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const [y, mo, d] = order === 'dmy' ? [c, b, a] : order === 'ymd' ? [a, b, c] : [c, a, b]
  const year = y < 100 ? 2000 + y : y
  const date = new Date(Date.UTC(year, mo - 1, d))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null
  return date.toISOString().slice(0, 10)
}

/** `skipRows` counts non-blank records before the header, as `parseCsv` shows them. */
export function mapRows(text: string, options: ImportTemplateOptions): { rows: ParsedRow[], errors: RowError[] } {
  const { columns: col } = options
  const rows: ParsedRow[] = []
  const errors: RowError[] = []
  const amountCells = 'amount' in col ? [col.amount] : [col.inflow, col.outflow]
  const needed = Math.max(col.date, col.description, ...amountCells)
  for (const { line, cells } of records(text, options.delimiter).slice(options.skipRows + (options.hasHeader ? 1 : 0))) {
    if (cells.length <= needed) { errors.push({ line, reason: 'columns' }); continue }
    const bookedOn = parseDate(cells[col.date]!, options.dateFormat)
    if (!bookedOn) { errors.push({ line, reason: 'date' }); continue }
    let amount: number | null
    if ('amount' in col) amount = parseSignedAmount(cells[col.amount]!, options.numberFormat)
    else {
      const [inflow, outflow] = [cells[col.inflow]!, cells[col.outflow]!].map(s => (s.trim() === '' ? 0 : parseSignedAmount(s, options.numberFormat)))
      amount = inflow === null || outflow === null ? null : Math.abs(inflow!) - Math.abs(outflow!)
    }
    // Same ±1 M€ bound as the API: beyond it the int4 column would overflow.
    if (amount === null || Math.abs(amount) > 100_000_000) { errors.push({ line, reason: 'amount' }); continue }
    const amountCents = (options.sign === 'inverted' ? -amount : amount) || 0
    if (amountCents === 0) { errors.push({ line, reason: 'zero' }); continue }
    const description = cells[col.description]!.replace(/\s+/g, ' ').trim()
    const note = col.note === undefined ? '' : (cells[col.note] ?? '').replace(/\s+/g, ' ').trim()
    rows.push({ line, bookedOn, amountCents, description, note, fingerprint: fingerprint(bookedOn, amountCents, description) })
  }
  return { rows, errors }
}

const sample = <T>(xs: T[], n = 30) => xs.slice(0, n)
const mostly = (cells: string[], ok: (s: string) => boolean) => {
  const filled = cells.filter(c => c.trim())
  return filled.length > 0 && filled.filter(ok).length / filled.length >= 0.8
}
const looksAmount = (s: string) => parseSignedAmount(s, 'comma') !== null || parseSignedAmount(s, 'dot') !== null
const firstDateFormat = (cells: string[]) => DATE_FORMATS.find(f => mostly(cells, c => parseDate(c, f) !== null))

// Header names in order of preference: a clean merchant name beats a bank's long description.
const HEADS = {
  date: [/^data operazione$/i, /^data$/i, /^date$/i, /^(data|date)\b/i],
  description: [/^nome$/i, /^(merchant|payee|beneficiario)/i, /^descrizione$/i, /^description$/i, /descrizione|description|causale|dettagli|details/i],
  amount: [/^totale$/i, /^importo\b/i, /^amount$/i, /importo|amount|^netto$|^lordo$/i],
  inflow: [/^(entrate|accrediti|avere|credit)/i],
  outflow: [/^(uscite|addebiti|dare|debit)/i],
  note: [/^descrizione$/i, /^(note|causale|memo|tipologia|tipo)$/i]
}

/**
 * Best guess at how to read a bank export: delimiter, preamble lines, header, columns (by header name, else by what
 * the cells hold), number and date format, sign, and whether it is a PayPal activity export. The user checks it.
 */
export function guessOptions(text: string): ImportTemplateOptions {
  // The delimiter that splits most records into the same number of cells.
  const delimiter = ([';', ','] as const).map((d) => {
    const lens = sample(records(text, d), 40).map(r => r.cells.length)
    const mode = lens.sort((a, b) => lens.filter(x => x === b).length - lens.filter(x => x === a).length)[0] ?? 1
    return { d, score: mode > 1 ? lens.filter(x => x === mode).length * mode : 0 }
  }).sort((a, b) => b.score - a.score)[0]!.d
  const all = records(text, delimiter).map(r => r.cells.map(c => c.trim()))
  const width = Math.max(...sample(all, 40).map(r => r.length))
  // The header is the first full-width row that names a date column; data starts after it.
  const headerAt = all.findIndex(r => r.length === width && r.some(c => HEADS.date.some(re => re.test(c))))
  const dataAt = headerAt >= 0 ? headerAt + 1 : all.findIndex(r => r.length === width && r.some(c => firstDateFormat([c])))
  const head = headerAt >= 0 ? all[headerAt]! : []
  const rows = sample(all.slice(Math.max(0, dataAt)))
  const col = (i: number) => rows.map(r => r[i] ?? '')
  const filled = (i: number) => col(i).filter(Boolean).length >= rows.length / 2
  const byHead = (key: keyof typeof HEADS, taken: number[] = []) => {
    for (const re of HEADS[key]) {
      const i = head.findIndex((h, k) => re.test(h) && !taken.includes(k) && (key === 'note' || filled(k)))
      if (i >= 0) return i
    }
    return -1
  }
  const range = [...Array(width).keys()]
  let date = byHead('date')
  if (date < 0) date = range.find(i => firstDateFormat(col(i))) ?? 0
  let amount = byHead('amount', [date])
  const inflow = byHead('inflow', [date])
  const outflow = byHead('outflow', [date, inflow])
  const split = amount < 0 && inflow >= 0 && outflow >= 0
  if (amount < 0 && !split) amount = [...range].reverse().find(i => i !== date && mostly(col(i), looksAmount)) ?? Math.min(2, width - 1)
  const used = split ? [date, inflow, outflow] : [date, amount]
  let description = byHead('description', used)
  if (description < 0) {
    const avg = (i: number) => col(i).reduce((s, c) => s + c.length, 0)
    description = range.filter(i => !used.includes(i)).sort((a, b) => avg(b) - avg(a))[0] ?? 1
  }
  const noteAt = byHead('note', [...used, description])
  const amountCells = split ? [...col(inflow), ...col(outflow)] : col(amount)
  const plain = amountCells.map(c => c.replace(/[\s€+-]/g, ''))
  const numberFormat = plain.some(c => /,\d{1,2}$/.test(c)) ? 'comma' : plain.some(c => /\.\d{1,2}$/.test(c)) ? 'dot' : 'comma'
  // Card exports list spending as positive figures: a clear positive majority means the sign is inverted.
  const signs = split ? [] : col(amount).map(c => parseSignedAmount(c, numberFormat)).filter((n): n is number => n !== null && n !== 0)
  const sign = signs.length >= 3 && signs.filter(n => n > 0).length / signs.length > 0.6 ? 'inverted' : 'signed'
  const paypal = head.some(h => /^codice transazione$|^transaction id$/i.test(h))
  return {
    delimiter, skipRows: Math.max(0, headerAt >= 0 ? headerAt : dataAt), hasHeader: headerAt >= 0, numberFormat,
    dateFormat: firstDateFormat(col(date)) ?? 'DD/MM/YYYY', sign, ...(paypal ? { mode: 'paypal' as const } : {}),
    columns: {
      date, description, ...(noteAt >= 0 ? { note: noteAt } : {}),
      ...(split ? { inflow, outflow } : { amount })
    }
  }
}
