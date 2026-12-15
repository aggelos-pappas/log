import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { siFiverr, siGmail } from 'simple-icons'
import { siTelegram } from 'simple-icons'

export function brandIconOf(icon: { slug: string; hex: string; path: string }): IconDefinition {
  return { prefix: 'fab', iconName: icon.slug, icon: [24, 24, [], icon.hex, icon.path] } as unknown as IconDefinition
}

export const faFiverr = brandIconOf(siFiverr)
export const faGmail = brandIconOf(siGmail)
export const faTelegram = brandIconOf(siTelegram)
