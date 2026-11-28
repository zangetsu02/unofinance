import { jsonb, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core'
import { user } from './auth'

// context is 'personal' or 'project:<uuid>'; no FK on the project part, so deleting a project leaves its row behind.
export const dashboards = pgTable('dashboards', {
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  context: text('context').notNull(),
  layout: jsonb('layout').$type<{ id: string, visible: boolean }[]>().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
}, t => [primaryKey({ columns: [t.userId, t.context] })])
