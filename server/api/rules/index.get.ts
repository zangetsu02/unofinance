export default defineEventHandler(async event => loadRules((await requireUser(event)).id))
