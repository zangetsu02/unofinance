import { z } from 'zod'
import { ACCOUNT_KINDS, BILL_KINDS, DATE_FORMATS } from '../../shared/personal-types'
import { isoDate } from './project-input'
import { MONTH_PATTERN } from '../../shared/project-math'
import { CATEGORY_HUES } from '../../shared/theme'
import { CATEGORY_ICONS } from '../../shared/category-style'

const name = z.string().trim().min(1).max(60)
const signedCents = z.number().int().min(-100_000_000).max(100_000_000)
const description = z.string().trim().min(1).max(500)
const note = z.string().max(500)

export const accountInput = z.object({ name, kind: z.enum(ACCOUNT_KINDS), openingCents: signedCents.default(0) })

export const txnInput = z.object({
  accountId: z.uuid(),
  bookedOn: isoDate,
  amountCents: signedCents.refine(n => n !== 0),
  description,
  note: note.default('')
})

// The account is fixed after creation; categoryId sets categorySource 'manual' (null clears it).
export const txnPatchInput = txnInput.omit({ accountId: true }).extend({ note, categoryId: z.uuid().nullable() }).partial()

export const categoryInput = z.object({
  name, parentId: z.uuid().nullable().default(null), kind: z.enum(['expense', 'income']),
  color: z.enum(CATEGORY_HUES).default('slate'), icon: z.enum(CATEGORY_ICONS).default('tag')
})

// Omitted colour or icon keep their stored value instead of falling back to the defaults.
export const categoryPatchInput = categoryInput.extend({ color: z.enum(CATEGORY_HUES).optional(), icon: z.enum(CATEGORY_ICONS).optional() })

export const ruleInput = z.object({ pattern: z.string().trim().min(2).max(100), direction: z.enum(['out', 'in']), categoryId: z.uuid() })

export const bulkCategoryInput = z.object({ ids: z.array(z.uuid()).min(1).max(500), categoryId: z.uuid().nullable() })

export const txnQuery = z.object({
  accountId: z.uuid().optional(),
  month: z.string().regex(MONTH_PATTERN).optional(),
  categoryId: z.uuid().optional(),
  uncategorized: z.literal('1').optional(),
  q: z.string().trim().max(100).optional()
})

const transferKind = z.enum(['transfer', 'card_payment'])

// Either a manual pair of two existing rows, or one row plus the cash/card account that gets a generated counterpart.
export const transferInput = z.union([
  z.object({ outId: z.uuid(), inId: z.uuid(), kind: transferKind.optional() }).strict(),
  z.object({ txnId: z.uuid(), accountId: z.uuid() }).strict()
])

export const transferPatchInput = z.object({ status: z.enum(['confirmed', 'rejected']), kind: transferKind.optional() })

export const transferQuery = z.object({ status: z.enum(['pending', 'confirmed']).optional() })

/** Decoded CSV text over this many characters → 413. */
export const MAX_CSV_CHARS = 5 * 1024 * 1024

const column = z.number().int().min(0).max(200)
const baseColumns = { date: column, description: column, note: column.optional() }

export const importOptionsInput = z.object({
  delimiter: z.enum([',', ';']),
  skipRows: z.number().int().min(0).max(50),
  hasHeader: z.boolean(),
  numberFormat: z.enum(['comma', 'dot']),
  dateFormat: z.enum(DATE_FORMATS),
  sign: z.enum(['signed', 'inverted']),
  // `paypal` names the account's PayPal movements from a PayPal export instead of importing rows.
  mode: z.enum(['movements', 'paypal']).optional(),
  // Strict, so a mapping with both `amount` and `inflow`/`outflow` is rejected instead of silently picking one.
  columns: z.union([
    z.strictObject({ ...baseColumns, amount: column }),
    z.strictObject({ ...baseColumns, inflow: column, outflow: column })
  ])
})

export const importTemplateInput = z.object({ name: z.string().trim().min(1).max(60), options: importOptionsInput })

export const importPreviewInput = z.object({ accountId: z.uuid(), options: importOptionsInput, text: z.string() })

export const paypalInput = importPreviewInput.extend({ lines: z.array(z.number().int().min(1)).min(1).max(100_000) })

export const importInput = importPreviewInput.extend({
  templateId: z.uuid().nullable().default(null),
  fileName: z.string().trim().min(1).max(200),
  lines: z.array(z.number().int().min(1)).min(1).max(100_000)
})

/** Like `readInput`, but a `text` over `MAX_CSV_CHARS` → 413 before any other check. */
export async function readCsvInput<S extends z.ZodType>(event: Parameters<typeof readBody>[0], schema: S, message: string): Promise<z.output<S>> {
  const body = await readBody(event)
  if (typeof body?.text === 'string' && body.text.length > MAX_CSV_CHARS) throw createError({ statusCode: 413, statusMessage: 'CSV too large' })
  const parsed = schema.safeParse(body)
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: message })
  return parsed.data
}

const positiveCents = z.number().int().min(1).max(100_000_000)

export const jarInput = z.object({ accountId: z.uuid(), name, targetCents: positiveCents.nullable().default(null), targetOn: isoDate.nullable().default(null) })
/** On create only: money the bank already keeps in a box, outside both its statement and the account's opening balance. */
export const jarCreateInput = jarInput.extend({ inBoxCents: z.number().int().min(0).max(100_000_000).default(0), movedOn: isoDate.optional() })

// The account is fixed after creation: its moves were checked against that account's balance.
export const jarPatchInput = z.object({ name, targetCents: positiveCents.nullable(), targetOn: isoDate.nullable() }).partial()

export const jarMoveInput = z.object({ amountCents: signedCents.refine(n => n !== 0), movedOn: isoDate, note: note.default('') })

export const billInput = z.object({
  name: description,
  kind: z.enum(BILL_KINDS),
  amountCents: positiveCents,
  amountMode: z.enum(['fixed', 'average']).default('fixed'),
  dueDay: z.number().int().min(1).max(31),
  accountId: z.uuid(),
  categoryId: z.uuid().nullable().default(null),
  startOn: isoDate,
  endMode: z.enum(['never', 'date', 'count']).default('never'),
  endOn: isoDate.nullable().default(null),
  endCount: z.number().int().min(1).max(1200).nullable().default(null),
  matchKey: z.string().trim().min(1).max(500),
  status: z.enum(['proposed', 'active', 'dismissed']).default('active')
}).superRefine((b, ctx) => {
  if (b.endMode === 'date' && (b.endOn === null || b.endOn < b.startOn)) ctx.addIssue({ code: 'custom', message: 'end date must not precede the start' })
  if (b.endMode === 'count' && b.endCount === null) ctx.addIssue({ code: 'custom', message: 'end count required' })
})

export const monthQuery = z.object({ month: z.string().regex(MONTH_PATTERN).optional(), categoryId: z.uuid().optional() })

export const rangeQuery = z.object({ from: isoDate.optional(), to: isoDate.optional() }).refine(r => !r.from || !r.to || r.from <= r.to)
