import { z } from 'zod'
import { RESOURCE_KINDS } from '../../shared/types'
import { validate as isUuid } from 'uuid'

const name = z.string().trim().min(1).max(80)
const text = z.string().max(500).default('')
const cents = z.number().int().min(0).max(100_000_000)
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((s) => {
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
})

export const projectNameInput = z.object({ name: z.string().trim().min(1).max(60) })

export const clientInput = z.object({
  name,
  offer: text,
  oneOffCents: cents.nullable().default(null),
  oneOffOn: isoDate.nullable().default(null),
  feeCents: cents.nullable().default(null),
  feeStartOn: isoDate.nullable().default(null),
  feeEndOn: isoDate.nullable().default(null)
}).superRefine((c, ctx) => {
  const bad = (m: string) => ctx.addIssue({ code: 'custom', message: m })
  if ((c.oneOffCents === null) !== (c.oneOffOn === null)) bad('one-off amount and date go together')
  if ((c.feeCents === null) !== (c.feeStartOn === null)) bad('fee amount and start go together')
  if (c.feeEndOn !== null && (c.feeStartOn === null || c.feeEndOn < c.feeStartOn)) bad('fee end needs a fee and must not precede its start')
})

export const resourceInput = z.object({
  kind: z.enum(RESOURCE_KINDS),
  name,
  provider: text,
  deactivatedOn: isoDate.nullable().default(null)
})

export const paymentInput = z.object({
  amountCents: cents,
  paidOn: isoDate,
  months: z.number().int().min(1).max(120)
})

/** Server-local date, not UTC. */
export function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Parses the request body or throws 400 with `message`. */
export async function readInput<S extends z.ZodType>(event: Parameters<typeof readBody>[0], schema: S, message: string): Promise<z.output<S>> {
  const parsed = schema.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: message })
  return parsed.data
}

/** A nested route id: 404 when it is not a uuid (it would otherwise reach Postgres and 500). */
export function uuidParam(event: Parameters<typeof getRouterParam>[0], name: string): string {
  const v = getRouterParam(event, name) ?? ''
  if (!isUuid(v)) throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  return v
}
