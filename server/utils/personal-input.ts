import { z } from 'zod'
import { ACCOUNT_KINDS } from '../../shared/personal-types'
import { isoDate } from './project-input'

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

export const categoryInput = z.object({ name, parentId: z.uuid().nullable().default(null), kind: z.enum(['expense', 'income']) })

export const ruleInput = z.object({ pattern: z.string().trim().min(2).max(100), direction: z.enum(['out', 'in']), categoryId: z.uuid() })

export const bulkCategoryInput = z.object({ ids: z.array(z.uuid()).min(1).max(500), categoryId: z.uuid().nullable() })

export const txnQuery = z.object({
  accountId: z.uuid().optional(),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
  categoryId: z.uuid().optional(),
  uncategorized: z.literal('1').optional(),
  q: z.string().trim().max(100).optional()
})
