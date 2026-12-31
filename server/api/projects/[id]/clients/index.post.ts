import { v7 as uuidv7 } from 'uuid'
import { clients } from '../../../../database/schema'

export default defineEventHandler(async (event) => {
  const project = await getOwnedProject(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  const input = await readInput(event, clientInput, 'Invalid client')
  const [row] = await useDB().insert(clients).values({ ...input, id: uuidv7(), userId: user.id, projectId: project.id }).returning()
  setResponseStatus(event, 201)
  return toClient(row!)
})
