import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCheck, faDesktop } from '@fortawesome/free-solid-svg-icons'
import { cn, Spinner, toast } from '@listeningkit/ui'
import { api, errorText, useSelectedTeam } from '@/lib/controlApi'
import { brand, ConsoleLayout, Marked, Scribble } from './ConsoleLayout'

type LinkView = { userCode: string; deviceName: string; status: string; expiresAt: string }

export function normalCode(code: string): string {
  const raw = code.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return raw.length === 8 ? `${raw.slice(0, 4)}-${raw.slice(4)}` : ''
}

export function LinkPage() {
  const [params] = useSearchParams()
  const code = normalCode(params.get('code') ?? '')
  const { team } = useSelectedTeam()
  const teamId = team?.id ?? null
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const link = useQuery({
    queryKey: ['runtimeLink', teamId, code],
    queryFn: () => api<LinkView>(`/teams/${teamId}/links/${code}`),
    enabled: Boolean(teamId && code),
    retry: false,
  })

  async function approve() {
    if (!teamId) return
    setBusy(true)
    try {
      await api(`/teams/${teamId}/links/${code}/approve`, { method: 'POST', body: {} })
      await queryClient.invalidateQueries({ queryKey: ['controlWorkspaces', teamId] })
      setDone(true)
      toast.success('This computer is linked.')
    } catch (error) {
      toast.error(errorText(error))
    } finally {
      setBusy(false)
    }
  }

  const headline = 'mt-2 text-[38px] font-black leading-[1.04] tracking-[-1.2px] sm:text-[52px] sm:tracking-[-1.6px]'
  const lede = 'mt-3 text-[17px] font-medium leading-7 text-[#5B6B7E] sm:text-[19px]'

  if (done || link.data?.status === 'approved' || link.data?.status === 'collected') {
    return (
      <ConsoleLayout title="" subtitle="">
        <span className="flex size-14 items-center justify-center rounded-[16px] bg-[#EFF6FF] text-[#2B7FFF]"><FontAwesomeIcon icon={faCheck} className="size-6" /></span>
        <h1 className={cn(headline, 'mt-6')}>Computer <Scribble>linked</Scribble>.</h1>
        <p className={lede}>Your terminal finishes the rest by itself. Keep that window open while you use log.</p>
        <div className="mt-7"><Link to="/console/start" className={brand.blue}>Go to Home</Link></div>
      </ConsoleLayout>
    )
  }

  return (
    <ConsoleLayout title="" subtitle="">
      <p className="text-[15px] font-bold text-ink/40">Link a computer</p>
      <h1 className={headline}>Link this <Scribble>computer</Scribble>?</h1>
      <p className={lede}>Only approve a computer you just ran <Marked>log runtime link</Marked> on. It will run your log requests and keep your accounts on that machine.</p>
      <div className={cn(brand.panel, 'mt-7')}>
        {!code ? <p className="px-5 py-5 font-medium text-[#5B6B7E]">This link has no code. Run <code className="font-sans font-bold">log runtime link</code> again.</p>
          : link.isLoading || !teamId ? <div className="px-5 py-5"><Spinner className="min-h-0 p-0" label="Loading" /></div>
          : link.isError ? <p className="px-5 py-5 font-medium text-[#5B6B7E]">{errorText(link.error)}</p>
          : link.data ? (
            <div className="flex flex-wrap items-center gap-4 px-5 py-5">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-[#EFF6FF] text-[#2B7FFF]"><FontAwesomeIcon icon={faDesktop} className="size-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-lg font-black tracking-[-0.3px]">{link.data.deviceName}</p>
                <p className="font-medium text-[#5B6B7E]">Check the code in your terminal matches</p>
              </div>
              <p className="rounded-[12px] bg-[#F8F9FA] px-4 py-2 font-mono text-2xl font-bold tracking-[0.12em] text-ink">{link.data.userCode}</p>
            </div>
          ) : null}
      </div>
      {link.data && link.data.status === 'pending' ? (
        <div className="mt-7 flex flex-wrap gap-3">
          <button type="button" disabled={busy} onClick={approve} className={brand.blue}>{busy ? 'Linking…' : 'Approve'}</button>
          <Link to="/console/start" className={brand.white}>Not my computer</Link>
        </div>
      ) : null}
    </ConsoleLayout>
  )
}
