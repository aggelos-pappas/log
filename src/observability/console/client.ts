import { db } from '../../inbox/store'
import { schemaActionIndex } from '../../platformKit/schema/index'
import { projectConsoleEvents } from './helpers'

export function readConsoleEvents() {
  return projectConsoleEvents(db(), schemaActionIndex())
}
