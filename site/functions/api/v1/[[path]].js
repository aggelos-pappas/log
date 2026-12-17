export async function onRequest({ request }) {
  const { pathname, search } = new URL(request.url)
  const upstream = new URL('https://mcp.listeningkit.com')
  upstream.pathname = pathname
  upstream.search = search

  const headers = new Headers()
  for (const name of ['accept', 'content-type', 'origin', 'x-csrf-token', 'stripe-signature']) {
    const value = request.headers.get(name)
    if (value !== null) headers.set(name, value)
  }
  const session = request.headers.get('cookie')?.split(';').map(item => item.trim()).find(item => item.startsWith('logSession='))
  if (session) headers.set('cookie', session)

  const response = await fetch(upstream, {
    method: request.method,
    headers,
    body: request.body,
    redirect: 'manual',
  })
  const result = new Response(response.body, response)
  result.headers.set('cache-control', 'private, no-store')
  return result
}
