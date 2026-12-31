import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { decodeCsv, guessOptions, mapRows, parseCsv, parseDate, parseSignedAmount } from '../../shared/csv'
import type { ImportTemplateOptions } from '../../shared/personal-types'

const base: ImportTemplateOptions = {
  delimiter: ';', skipRows: 2, hasHeader: true, numberFormat: 'comma', dateFormat: 'DD/MM/YYYY', sign: 'signed',
  columns: { date: 0, description: 1, inflow: 2, outflow: 3 }
}

describe('decodeCsv', () => {
  it('falls back to windows-1252 when the bytes are not utf-8', () => {
    expect(decodeCsv(new Uint8Array([0x63, 0x61, 0x66, 0x66, 0xE8]))).toEqual({ text: 'caffè', encoding: 'windows-1252' })
  })
  it('reads utf-8 and strips the BOM', () => {
    const bytes = new Uint8Array([0xEF, 0xBB, 0xBF, ...new TextEncoder().encode('caffè;1')])
    expect(decodeCsv(bytes)).toEqual({ text: 'caffè;1', encoding: 'utf-8' })
  })
})

describe('parseCsv', () => {
  it('handles quotes, separators and newlines inside quotes, CRLF and blank lines', () => {
    expect(parseCsv('a;"b;\nc";d\r\n\r\n', ';')).toEqual([['a', 'b;\nc', 'd']])
  })
  it('unescapes doubled quotes and keeps empty fields', () => {
    expect(parseCsv('"say ""hi""",,x\n1,2', ',')).toEqual([['say "hi"', '', 'x'], ['1', '2']])
  })
})

describe('parseSignedAmount', () => {
  it('reads signs, grouping and the chosen decimal separator', () => {
    expect(parseSignedAmount('1.234,56', 'comma')).toBe(123456)
    expect(parseSignedAmount('-12,50', 'comma')).toBe(-1250)
    expect(parseSignedAmount('12,50-', 'comma')).toBe(-1250)
    expect(parseSignedAmount('+3', 'comma')).toBe(300)
    expect(parseSignedAmount('€ -1,5', 'comma')).toBe(-150)
    expect(parseSignedAmount('1,234.56', 'dot')).toBe(123456)
    expect(parseSignedAmount('-0.99', 'dot')).toBe(-99)
  })
  it('rejects what is not an amount', () => {
    for (const raw of ['12,505', 'abc', '', '-', '-1-', '1.234,56'])
      expect(parseSignedAmount(raw, raw === '1.234,56' ? 'dot' : 'comma'), raw).toBeNull()
  })
})

function dateCases() {
  expect(parseDate('31/01/26', 'DD/MM/YY')).toBe('2026-01-31')
  expect(parseDate('30/02/2026', 'DD/MM/YYYY')).toBeNull()
  expect(parseDate('29/02/2024', 'DD/MM/YYYY')).toBe('2024-02-29')
  expect(parseDate('2026-01-31', 'YYYY-MM-DD')).toBe('2026-01-31')
  expect(parseDate('01.03.2026', 'DD.MM.YYYY')).toBe('2026-03-01')
  expect(parseDate('01-03-2026', 'DD-MM-YYYY')).toBe('2026-03-01')
  expect(parseDate('03/01/2026', 'MM/DD/YYYY')).toBe('2026-03-01')
  expect(parseDate('1/3/2026', 'DD/MM/YYYY')).toBe('2026-03-01')
  expect(parseDate('2026-01-31', 'DD/MM/YYYY')).toBeNull()
  expect(parseDate('13/13/2026', 'DD/MM/YYYY')).toBeNull()
}

describe('parseDate', () => {
  it('validates calendar dates', dateCases)
  it('does not shift with the time zone', () => {
    const tz = process.env.TZ
    process.env.TZ = 'America/Los_Angeles'
    try {
      expect(new Date(2026, 2, 1).getTimezoneOffset()).toBe(480)
      dateCases()
    } finally {
      if (tz === undefined) delete process.env.TZ
      else process.env.TZ = tz
    }
  })
})

describe('mapRows', () => {
  it('maps rows and lists bad ones by file line', () => {
    const text = [
      'Estratto conto',
      'Conto: IT00',
      'Data;Descrizione;Entrate;Uscite',
      '32/01/2026;Bad date;;10,00',
      '02/01/2026;Nothing;;',
      '03/01/2026;Stipendio;1.500,00;',
      '04/01/2026;Caffè;;1,20',
      '05/01/2026;Too big;1.000.000,01;'
    ].join('\n')
    const { rows, errors } = mapRows(text, base)
    expect(rows.map(r => [r.line, r.bookedOn, r.amountCents, r.description])).toEqual([
      [6, '2026-01-03', 150000, 'Stipendio'],
      [7, '2026-01-04', -120, 'Caffè']
    ])
    expect(rows[1]!.fingerprint).toBe('2026-01-04|-120|CAFFE')
    expect(errors).toEqual([{ line: 4, reason: 'date' }, { line: 5, reason: 'zero' }, { line: 8, reason: 'amount' }])
  })

  it('inverts card exports and reports amount and column errors', () => {
    const text = 'date,desc,amount,note\n2026-03-01,Shop,12.50,gift\n2026-03-02,Refund,-3.00\n2026-03-03,Bad,1x\n2026-03-04'
    const { rows, errors } = mapRows(text, {
      ...base, delimiter: ',', skipRows: 0, numberFormat: 'dot', dateFormat: 'YYYY-MM-DD', sign: 'inverted',
      columns: { date: 0, description: 1, amount: 2, note: 3 }
    })
    expect(rows.map(r => [r.amountCents, r.note])).toEqual([[-1250, 'gift'], [300, '']])
    expect(errors).toEqual([{ line: 4, reason: 'amount' }, { line: 5, reason: 'columns' }])
  })

  it('reads a real italian export', () => {
    const bytes = new Uint8Array([
      ...new TextEncoder().encode('Banca;\r\n\r\nData;Descrizione;Importo\r\n05/02/2026;"Bar; centro\r\nMilano";12,50-\r\n06/02/2026;Rimborso '),
      0xE8, ...new TextEncoder().encode(';1.234,56\r\nxx;Bad;1,00\r\n\r\n\r\n')
    ])
    const { text, encoding } = decodeCsv(bytes)
    expect(encoding).toBe('windows-1252')
    const { rows, errors } = mapRows(text, { ...base, skipRows: 1, columns: { date: 0, description: 1, amount: 2 } })
    expect(rows.map(r => [r.line, r.amountCents, r.description])).toEqual([[4, -1250, 'Bar; centro Milano'], [6, 123456, 'Rimborso è']])
    expect(errors).toEqual([{ line: 7, reason: 'date' }])
  })
})

describe('guessOptions', () => {
  const file = (name: string) => decodeCsv(new Uint8Array(readFileSync(new URL(`../fixtures/csv/${name}`, import.meta.url)))).text

  it('reads an Italian bank export with a preamble', () => {
    expect(guessOptions(file('bank-oct-nov-win1252.csv'))).toEqual({
      delimiter: ';', skipRows: 2, hasHeader: true, numberFormat: 'comma', dateFormat: 'DD/MM/YYYY', sign: 'signed',
      columns: { date: 0, description: 1, amount: 2, note: 3 }
    })
  })

  it('reads a card export with dot decimals and positive spending', () => {
    expect(guessOptions(file('card-nov.csv'))).toEqual({
      delimiter: ',', skipRows: 0, hasHeader: true, numberFormat: 'dot', dateFormat: 'YYYY-MM-DD', sign: 'inverted',
      columns: { date: 0, description: 1, amount: 2 }
    })
  })

  it('prefers the merchant name and keeps the bank description as note (Hype)', () => {
    const hype = 'Data operazione,Data contabile,Iban,Tipologia,Nome,Descrizione,Importo ( € )\n'
      + '30/12/2026,,IT20X,Pagamento,eni,DISTRIBUTORE ENI VALMONTONE,-66.35\n'
      + '30/12/2026,30/12/2026,IT20X,Addebito diretto,Unidata s p a,FAT 231754,-27.9\n'
      + '29/12/2026,,IT20X,Pagamento,Tabacchi,TABACCHI ROMA,-4\n'
    expect(guessOptions(hype)).toEqual({
      delimiter: ',', skipRows: 0, hasHeader: true, numberFormat: 'dot', dateFormat: 'DD/MM/YYYY', sign: 'signed',
      columns: { date: 0, description: 4, amount: 6, note: 5 }
    })
  })

  it('recognises a PayPal activity export, its Totale and its mode', () => {
    const paypal = '"Data","Orario","Fuso orario","Nome","Tipo","Stato","Valuta","Importo","Tariffe","Totale","Codice transazione","Descrizione"\n'
      + '"09/12/2026","00:50:59","CET","Crunchyroll, LLC","Pagamento","Completata","EUR","-7,49","0,00","-7,49","7NH","" \n'
      + '"09/12/2026","00:50:59","CET","","Bonifico","In sospeso","EUR","7,49","0,00","7,49","8JD",""\n'
      + '"15/12/2026","12:52:49","CET","Valve","Pagamento","Completata","EUR","-5,98","0,00","-5,98","9XX",""\n'
    expect(guessOptions(paypal)).toMatchObject({
      delimiter: ',', skipRows: 0, hasHeader: true, numberFormat: 'comma', dateFormat: 'DD/MM/YYYY', sign: 'signed', mode: 'paypal',
      columns: { date: 0, description: 3, amount: 9 }
    })
  })
})
