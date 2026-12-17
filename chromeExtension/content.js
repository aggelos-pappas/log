document.documentElement.dataset.logExtension = '1'
window.postMessage({ source: 'logConnectExtension', type: 'ready' }, window.location.origin)

chrome.runtime.onMessage.addListener((message) => {
  if (!message || message.type !== 'logConnectSessions') return
  window.postMessage({ source: 'logConnectExtension', sessions: message.sessions }, window.location.origin)
})

window.addEventListener('message', (event) => {
  if (event.source !== window || !event.data || event.data.source !== 'logConsole' || event.data.type !== 'gather') return
  chrome.runtime.sendMessage({ type: 'logGatherSessions' }, (answer) => {
    window.postMessage({ source: 'logConnectExtension', sessions: (answer && answer.sessions) || [] }, window.location.origin)
  })
})
