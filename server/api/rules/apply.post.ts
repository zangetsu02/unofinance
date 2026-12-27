export default defineEventHandler(async event => ({ updated: await applyRules((await requireUser(event)).id) }))
