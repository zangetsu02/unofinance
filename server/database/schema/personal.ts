import { date, index, integer, jsonb, pgTable, text, timestamp, unique, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core'
import { user } from './auth'
import type { ImportTemplateOptions } from '../../../shared/personal-types'

const userId = () => text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' })
const createdAt = () => timestamp('created_at', { withTimezone: true }).defaultNow().notNull()

export const accounts = pgTable('accounts', {
  id: uuid('id').primaryKey(),
  userId: userId(),
  name: text('name').notNull(),
  kind: text('kind').notNull(),
  openingCents: integer('opening_cents').notNull().default(0),
  createdAt: createdAt()
}, t => [index('accounts_user_id_idx').on(t.userId)])

export const categories = pgTable('categories', {
  id: uuid('id').primaryKey(),
  userId: userId(),
  parentId: uuid('parent_id').references((): AnyPgColumn => categories.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  kind: text('kind').notNull(),
  color: text('color').notNull().default('slate'),
  icon: text('icon').notNull().default('tag')
}, t => [index('categories_user_id_idx').on(t.userId)])

export const importTemplates = pgTable('import_templates', {
  id: uuid('id').primaryKey(),
  userId: userId(),
  name: text('name').notNull(),
  options: jsonb('options').$type<ImportTemplateOptions>().notNull(),
  createdAt: createdAt()
}, t => [index('import_templates_user_id_idx').on(t.userId)])

export const imports = pgTable('imports', {
  id: uuid('id').primaryKey(),
  userId: userId(),
  accountId: uuid('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
  templateId: uuid('template_id').references(() => importTemplates.id, { onDelete: 'set null' }),
  fileName: text('file_name').notNull(),
  rowCount: integer('row_count').notNull(),
  createdAt: createdAt()
}, t => [index('imports_account_id_idx').on(t.accountId)])

export const bills = pgTable('bills', {
  id: uuid('id').primaryKey(),
  userId: userId(),
  name: text('name').notNull(),
  kind: text('kind').notNull(),
  amountCents: integer('amount_cents').notNull(),
  amountMode: text('amount_mode').notNull(),
  dueDay: integer('due_day').notNull(),
  accountId: uuid('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
  categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'set null' }),
  startOn: date('start_on', { mode: 'string' }).notNull(),
  endMode: text('end_mode').notNull(),
  endOn: date('end_on', { mode: 'string' }),
  endCount: integer('end_count'),
  matchKey: text('match_key').notNull(),
  status: text('status').notNull(),
  createdAt: createdAt()
}, t => [index('bills_user_id_idx').on(t.userId)])

export const transactions = pgTable('transactions', {
  id: uuid('id').primaryKey(),
  userId: userId(),
  accountId: uuid('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
  bookedOn: date('booked_on', { mode: 'string' }).notNull(),
  amountCents: integer('amount_cents').notNull(),
  description: text('description').notNull(),
  note: text('note').notNull().default(''),
  categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'set null' }),
  categorySource: text('category_source'),
  origin: text('origin').notNull(),
  importId: uuid('import_id').references(() => imports.id, { onDelete: 'cascade' }),
  billId: uuid('bill_id').references(() => bills.id, { onDelete: 'set null' }),
  fingerprint: text('fingerprint').notNull(),
  // Chronological rank inside its import, so same-day rows keep the file's order; 0 outside imports.
  position: integer('position').notNull().default(0),
  createdAt: createdAt()
}, t => [
  index('transactions_account_booked_idx').on(t.accountId, t.bookedOn),
  index('transactions_account_fingerprint_idx').on(t.accountId, t.fingerprint),
  index('transactions_import_id_idx').on(t.importId)
])

export const rules = pgTable('rules', {
  id: uuid('id').primaryKey(),
  userId: userId(),
  pattern: text('pattern').notNull(),
  direction: text('direction').notNull(),
  categoryId: uuid('category_id').notNull().references(() => categories.id, { onDelete: 'cascade' }),
  createdAt: createdAt()
}, t => [index('rules_user_id_idx').on(t.userId)])

// status: pending | confirmed | rejected (rejected rows stay so the pair is never proposed again).
export const transfers = pgTable('transfers', {
  id: uuid('id').primaryKey(),
  userId: userId(),
  kind: text('kind').notNull(),
  status: text('status').notNull(),
  outTxnId: uuid('out_txn_id').notNull().references(() => transactions.id, { onDelete: 'cascade' }),
  inTxnId: uuid('in_txn_id').notNull().references(() => transactions.id, { onDelete: 'cascade' }),
  generatedTxnId: uuid('generated_txn_id').references(() => transactions.id, { onDelete: 'set null' }),
  createdAt: createdAt()
}, t => [
  unique('transfers_out_in_unique').on(t.outTxnId, t.inTxnId),
  index('transfers_in_txn_id_idx').on(t.inTxnId),
  index('transfers_user_id_idx').on(t.userId)
])

export const jars = pgTable('jars', {
  id: uuid('id').primaryKey(),
  userId: userId(),
  accountId: uuid('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  targetCents: integer('target_cents'),
  targetOn: date('target_on', { mode: 'string' }),
  createdAt: createdAt()
}, t => [index('jars_account_id_idx').on(t.accountId)])

export const jarMoves = pgTable('jar_moves', {
  id: uuid('id').primaryKey(),
  userId: userId(),
  jarId: uuid('jar_id').notNull().references(() => jars.id, { onDelete: 'cascade' }),
  amountCents: integer('amount_cents').notNull(),
  movedOn: date('moved_on', { mode: 'string' }).notNull(),
  note: text('note').notNull().default(''),
  createdAt: createdAt()
}, t => [index('jar_moves_jar_id_idx').on(t.jarId)])
