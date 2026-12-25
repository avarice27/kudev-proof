import { z } from 'zod'
import { readPhoto } from '../../../../domain/photos'
import { operationsApi } from '../../../../services/operations'

export default operationsApi('visits', async (event, tx, actor) => {
  const data = await readPhoto(tx, actor, z.uuid().parse(getRouterParam(event, 'photo')))
  setHeader(event, 'Content-Type', 'image/jpeg')
  return data
})
