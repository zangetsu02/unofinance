// Guards the API only; page routes are left to the app.
export default defineEventHandler(async (event) => {
  // Normalise so case or encoding variants (/API/me, /api%2Fme) can't slip past the prefix check.
  let path = event.path.split('?')[0]!.toLowerCase()
  try {
    path = decodeURIComponent(path)
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'Bad Request' })
  }
  if (!path.startsWith('/api/') || path.startsWith('/api/auth/')) return
  const session = await getAuthSession(event)
  if (!session) throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  event.context.user = session.user
})
