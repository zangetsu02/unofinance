import { date, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { user } from './auth'
import { projects } from './projects'

export const clients = pgTable('clients', {
  id: uuid('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  offer: text('offer').notNull().default(''),
  oneOffCents: integer('one_off_cents'),
  oneOffOn: date('one_off_on', { mode: 'string' }),
  feeCents: integer('fee_cents'),
  feeStartOn: date('fee_start_on', { mode: 'string' }),
  feeEndOn: date('fee_end_on', { mode: 'string' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
}, t => [index('clients_project_id_idx').on(t.projectId)])
