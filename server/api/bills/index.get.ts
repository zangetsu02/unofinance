export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  return loadBillsView(user.id, today())
})
