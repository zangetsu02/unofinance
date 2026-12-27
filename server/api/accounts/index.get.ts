export default defineEventHandler(async event => loadAccounts((await requireUser(event)).id))
