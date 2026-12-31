import { sql } from 'drizzle-orm'
import { v7 as uuidv7 } from 'uuid'
import { categories } from '../../database/schema'
import { DEFAULT_CATEGORIES } from '../../../shared/default-categories'

// shortcut: deleting every category brings the defaults back; add a seeded flag if that bothers.
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const found = await loadCategories(user.id)
  if (found.length) return found
  const locale = getCookie(event, 'uf-locale') === 'en' ? 'en' : 'it'
  return useDB().transaction(async (tx) => {
    // Two first requests at once must not seed twice.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`categories:${user.id}`}))`)
    if ((await loadCategories(user.id, tx)).length) return loadCategories(user.id, tx)
    const rows = DEFAULT_CATEGORIES.flatMap((c) => {
      const id = uuidv7()
      return [
        { id, userId: user.id, parentId: null, name: c.name[locale], kind: c.kind, color: c.color, icon: c.icon },
        ...c.children.map(k => ({ id: uuidv7(), userId: user.id, parentId: id, name: k.name[locale], kind: c.kind, color: c.color, icon: k.icon }))
      ]
    })
    await tx.insert(categories).values(rows)
    return loadCategories(user.id, tx)
  })
})
