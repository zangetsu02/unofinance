import { v7 as uuidv7 } from 'uuid'
import { resourcePayments, resources } from '../../../../database/schema'

const body = resourceInput.extend({ firstPayment: paymentInput.optional() })

export default defineEventHandler(async (event) => {
  const project = await getOwnedProject(event, getRouterParam(event, 'id') ?? '')
  const user = await requireUser(event)
  const { firstPayment, ...input } = await readInput(event, body, 'Invalid resource')
  const out = await useDB().transaction(async (tx) => {
    const [row] = await tx.insert(resources).values({ ...input, id: uuidv7(), userId: user.id, projectId: project.id }).returning()
    const pays = firstPayment
      ? await tx.insert(resourcePayments).values({ ...firstPayment, id: uuidv7(), userId: user.id, resourceId: row!.id }).returning()
      : []
    return toResource(row!, pays)
  })
  setResponseStatus(event, 201)
  return out
})
