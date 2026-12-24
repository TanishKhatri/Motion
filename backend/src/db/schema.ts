import { pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core'

export const pages = pgTable('pages', {
  id: uuid().defaultRandom().primaryKey(),
  title: varchar({ length: 200 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})
