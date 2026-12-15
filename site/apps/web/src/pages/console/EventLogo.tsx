import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faFiverr, faGmail } from '@/lib/brandIcons'
import { faDiscord, faFacebook, faInstagram, faLinkedin, faRedditAlien, faSlack, faTiktok, faXTwitter, faYoutube } from '@fortawesome/free-brands-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { faMicrochip, faPlug } from '@fortawesome/free-solid-svg-icons'
import type { ConsoleEvent } from './eventsData'
import { faTelegram } from '@/lib/brandIcons'

const platformIcons: Record<string, IconDefinition> = { facebook: faFacebook, twitter: faXTwitter, discord: faDiscord, slack: faSlack, instagram: faInstagram, reddit: faRedditAlien, linkedin: faLinkedin, tiktok: faTiktok, youtube: faYoutube, fiverr: faFiverr, telegram: faTelegram, gmail: faGmail }

const modelLogos: Record<string, string> = { subq: '/logos/stack/subq.svg', jev: '/logos/tools/typesafeDark.svg' }

export function EventLogo({ platform, provider }: { platform?: ConsoleEvent['platform']; provider?: ConsoleEvent['provider'] }) {
  if (platform) return <FontAwesomeIcon icon={platformIcons[platform] ?? faPlug} className="size-4 shrink-0" aria-hidden="true" />
  if (!provider) return null
  const logo = modelLogos[provider]
  if (!logo) return <FontAwesomeIcon icon={faMicrochip} className="size-4 shrink-0" aria-hidden="true" />
  const mask = `url('${logo}') center / contain no-repeat`
  return <span aria-hidden="true" className="block size-5 shrink-0 bg-current" style={{ mask, WebkitMask: mask }} />
}
