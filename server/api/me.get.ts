export default defineEventHandler(async (event) => {
  const { id, email, name } = await requireUser(event)
  return { id, email, name }
})
