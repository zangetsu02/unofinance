import { z } from 'zod'
import { dashboards } from '../../database/schema'
import { WIDGETS } from '../../../shared/widgets'

const body = z.array(z.object({ id: z.string(), visible: z.boolean() }))

export default defineEventHandler(async (event) => {
  const { user, context, kind } = await resolveDashboardContext(event)
  const parsed = body.safeParse(await readBody(event))
  const ids = parsed.success ? parsed.data.map(w => w.id) : []
  const valid = parsed.success && new Set(ids).size === ids.length && ids.every(id => WIDGETS[kind].some(w => w.id === id))
  if (!valid) throw createError({ statusCode: 400, statusMessage: 'Invalid layout' })
  const layout = parsed.data!
  await useDB().insert(dashboards).values({ userId: user.id, context, layout })
    .onConflictDoUpdate({ target: [dashboards.userId, dashboards.context], set: { layout, updatedAt: new Date() } })
  setResponseStatus(event, 204)
  return null
})
