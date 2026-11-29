export default defineNitroPlugin(async (nitro) => {
  nitro.hooks.hook('close', releaseDB)
  try {
    // Fail at boot, not on the first request, when the auth secret is missing or short.
    useServerAuth()
    await migrateDB(useDB())
  } catch (e) {
    console.error('[db] migration failed:', e)
    // Nitro swallows plugin rejections in production; fail fast instead of serving without a schema.
    if (!import.meta.dev) process.exit(1)
    throw e
  }
})
