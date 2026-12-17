const CONSOLE = 'https://log.listeningkit.com/console/connections?connect=browser'
const PLATFORMS = [
  { platform: 'x', domains: ['x.com'], signedIn: ['auth_token'] },
  { platform: 'linkedin', domains: ['linkedin.com'], signedIn: ['li_at'] },
  { platform: 'slack', domains: ['slack.com'], signedIn: ['d'] },
  { platform: 'youtube', domains: ['youtube.com'], signedIn: ['SAPISID', '__Secure-3PAPISID'] },
  { platform: 'instagram', domains: ['instagram.com'], signedIn: ['sessionid'] },
  { platform: 'reddit', domains: ['reddit.com'], signedIn: ['reddit_session', 'token_v2'] },
  { platform: 'tiktok', domains: ['tiktok.com'], signedIn: ['sessionid'] },
]

async function sessionOf(entry) {
  const lists = await Promise.all(entry.domains.map((domain) => chrome.cookies.getAll({ domain })))
  const seen = new Map()
  for (const cookie of lists.flat()) if (!seen.has(cookie.name)) seen.set(cookie.name, { name: cookie.name, value: cookie.value, domain: cookie.domain, path: cookie.path })
  const cookies = [...seen.values()]
  return entry.signedIn.some((name) => seen.has(name)) ? { platform: entry.platform, cookies } : null
}

function deliver(tabId, payload) {
  const send = () => chrome.tabs.sendMessage(tabId, payload).catch(() => setTimeout(send, 500))
  send()
}

async function gather() {
  return (await Promise.all(PLATFORMS.map(sessionOf))).filter(Boolean)
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (!message || message.type !== 'logGatherSessions' || !sender.url || !sender.url.startsWith('https://log.listeningkit.com/')) return false
  gather().then((sessions) => reply({ sessions }))
  return true
})

chrome.action.onClicked.addListener(async () => {
  const sessions = await gather()
  const [open] = await chrome.tabs.query({ url: 'https://log.listeningkit.com/console/*' })
  const tab = open ? await chrome.tabs.update(open.id, { active: true, url: CONSOLE }) : await chrome.tabs.create({ url: CONSOLE })
  const ready = (tabId, info) => {
    if (tabId !== tab.id || info.status !== 'complete') return
    chrome.tabs.onUpdated.removeListener(ready)
    deliver(tab.id, { type: 'logConnectSessions', sessions })
  }
  chrome.tabs.onUpdated.addListener(ready)
})
