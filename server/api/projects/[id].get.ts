export default defineEventHandler(event => getOwnedProject(event, getRouterParam(event, 'id') ?? ''))
