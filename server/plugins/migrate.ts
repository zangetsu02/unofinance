export default defineNitroPlugin(async (nitro) => {
  nitro.hooks.hook('close', releaseDB)
  try {
    await migrateDB(useDB())
  } catch (e) {
    console.error('[db] migration failed:', e)
    // Nitro swallows plugin rejections in production; fail fast instead of serving without a schema.
    if (!import.meta.dev) process.exit(1)
    throw e
  }
})
