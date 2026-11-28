export default defineNitroPlugin(async () => {
  await migrateDB(useDB())
})
