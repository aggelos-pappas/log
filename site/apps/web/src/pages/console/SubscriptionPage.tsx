import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Spinner, toast } from '@listeningkit/ui'
import { api, errorText, useBilling, useSelectedTeam, useWorkspaces } from '@/lib/controlApi'
import { brand, ConsoleLayout, Marked, Scribble } from './ConsoleLayout'

const STATUS_TEXT: Record<string, string> = {
  active: 'Active',
  pastDue: 'Payment due. Your cloud machine is paused.',
  canceled: 'Canceled. Your cloud machine is stopped.',
  none: 'No plan',
}

const MACHINE_TEXT: Record<string, string> = {
  pending: 'Starting',
  connecting: 'Starting',
  ready: 'Running',
  offline: 'Offline',
  incompatible: 'Didn’t start',
}

function Row({ label, value, on = false }: { label: string; value: string; on?: boolean }) {
  return <div className="flex justify-between gap-4 border-b border-[#EEF1F4] py-3.5 font-medium last:border-0"><dt className="text-[#8796A8]">{label}</dt><dd className="flex items-center gap-2 text-right font-bold">{on ? <i className="size-2 rounded-full bg-emerald-500" /> : null}{value}</dd></div>
}

export function SubscriptionPage() {
  const { team } = useSelectedTeam()
  const teamId = team?.id ?? null
  const owner = team?.role === 'owner' || team?.role === 'admin'
  const billing = useBilling(teamId)
  const workspaces = useWorkspaces(teamId)
  const [busy, setBusy] = useState(false)
  const data = billing.data
  const plan = data?.plans.find((entry) => entry.id === data.plan) ?? null
  const machine = (workspaces.data ?? []).find((workspace) => workspace.provider === 'hosted' && workspace.status !== 'revoked') ?? null
  const day = (stamp: string | null | undefined) => stamp ? new Date(stamp).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : null
  const ends = day(data?.cancelsAt)
  const renews = ends ? null : day(data?.currentPeriodEnd)

  async function portal() {
    if (!teamId) return
    setBusy(true)
    try {
      const answer = await api<{ url: string }>(`/teams/${teamId}/billing/portal`, { method: 'POST', body: {} })
      window.location.assign(answer.url)
    } catch (error) {
      toast.error(errorText(error))
      setBusy(false)
    }
  }

  if (billing.isLoading) return <ConsoleLayout title="" subtitle=""><Spinner className="py-24" label="Loading" /></ConsoleLayout>
  if (billing.isError || !data) return <ConsoleLayout eyebrow="Billing" title="Billing" subtitle={errorText(billing.error)}>{null}</ConsoleLayout>

  if (data.status === 'none') {
    return (
      <ConsoleLayout eyebrow="Billing" title={<>No <Scribble>plan</Scribble> yet.</>} subtitle={<>You can run log free on your computer, or pick a cloud plan on <Link to="/console/start"><Marked>Home</Marked></Link>.</>}>
        <div className="grid gap-3.5 sm:grid-cols-3">
          {data.plans.map((entry) => (
            <div key={entry.id} className={brand.frame}><div className={brand.inner}>
              <p className="text-xl font-black tracking-[-0.4px]">{entry.name}</p>
              <p className="mt-1 font-medium text-[#5B6B7E]">Up to {entry.accounts} accounts</p>
              <p className="mt-3 text-[34px] font-black tracking-[-1px]">${entry.monthlyUsd}<span className="text-[15px] font-medium tracking-normal text-[#8796A8]"> /month</span></p>
            </div></div>
          ))}
        </div>
      </ConsoleLayout>
    )
  }

  return (
    <ConsoleLayout
      eyebrow="Billing"
      title={<>{plan?.name ?? data.plan}, <Scribble>${plan?.monthlyUsd ?? ''}</Scribble> a month.</>}
      subtitle={data.status === 'active' ? (ends ? `Canceled. Your cloud machine runs until ${ends}.` : renews ? `Renews ${renews}. Cancel any time.` : 'Cancel any time.') : STATUS_TEXT[data.status]}
    >
      <div className={brand.frame}><div className={brand.inner}>
        <dl>
          <Row label="Status" value={STATUS_TEXT[data.status] ?? data.status} on={data.status === 'active'} />
          {plan ? <Row label="Accounts" value={`Up to ${plan.accounts}`} /> : null}
          <Row label="Cloud machine" value={machine ? MACHINE_TEXT[machine.status] ?? machine.status : 'Not started'} on={machine?.status === 'ready'} />
          {renews && data.status === 'active' && plan ? <Row label="Next payment" value={`$${plan.monthlyUsd} on ${renews}`} /> : null}
          {ends && data.status === 'active' ? <Row label="Ends" value={ends} /> : null}
        </dl>
      </div></div>
      {owner && data.status === 'canceled' ? <div className="mt-7"><Link to="/console/start" className={brand.blue}>Pick a plan again</Link></div> : owner ? <div className="mt-7"><button type="button" disabled={busy} onClick={portal} className={brand.ink}>{busy ? 'Opening Stripe…' : data.status === 'pastDue' ? 'Update your card' : 'Change plan, card or cancel'}</button></div> : null}
    </ConsoleLayout>
  )
}
