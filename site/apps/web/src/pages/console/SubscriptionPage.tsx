import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Spinner, toast } from '@listeningkit/ui'
import { api, errorText, useBilling, useSelectedTeam, useWorkspaces, type PlanView } from '@/lib/controlApi'
import { ConsoleLayout } from './ConsoleLayout'
import { PlanPicker } from './StartPage'

const STATUS_TEXT: Record<string, string> = {
  active: 'Active',
  pastDue: 'Payment due. Your cloud machine is paused until it is paid.',
  canceled: 'Canceled. Your cloud machine is stopped.',
  none: 'No plan',
}

const MACHINE_TEXT: Record<string, string> = {
  pending: 'Starting',
  connecting: 'Starting',
  ready: 'Running',
  offline: 'Offline',
  incompatible: 'Could not start',
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-4 py-3 text-[15px]"><dt className="text-neutral-500">{label}</dt><dd className="text-right text-ink">{value}</dd></div>
}

export function SubscriptionPage() {
  const { team } = useSelectedTeam()
  const teamId = team?.id ?? null
  const owner = team?.role === 'owner' || team?.role === 'admin'
  const billing = useBilling(teamId)
  const workspaces = useWorkspaces(teamId)
  const [busy, setBusy] = useState<string | null>(null)
  const data = billing.data
  const plan = data?.plans.find((entry) => entry.id === data.plan) ?? null
  const machine = (workspaces.data ?? []).find((workspace) => workspace.provider === 'hosted' && workspace.status !== 'revoked') ?? null

  async function go(path: string, key: string, body: Record<string, string> = {}) {
    if (!teamId) return
    setBusy(key)
    try {
      const answer = await api<{ url: string }>(`/teams/${teamId}${path}`, { method: 'POST', body })
      window.location.assign(answer.url)
    } catch (error) {
      toast.error(errorText(error))
      setBusy(null)
    }
  }

  return (
    <ConsoleLayout title="Billing" subtitle="Your plan and payments.">
      {billing.isLoading ? <Spinner className="py-16" label="Loading" />
        : billing.isError || !data ? <p className="text-sm text-neutral-500">{errorText(billing.error)}</p>
        : data.status === 'none' ? (
          owner ? <PlanPicker plans={data.plans} busy={busy} onPick={(picked: PlanView) => go('/billing/checkout', picked.id, { plan: picked.id })} /> : <p className="text-sm text-neutral-500">Ask the team owner to pick a plan.</p>
        ) : (
          <div className="space-y-6">
            <div className="rounded-3xl bg-[#F8F9FA] p-6">
              <p className="text-sm text-neutral-500">Plan</p>
              <p className="mt-1 text-[28px] font-medium tracking-[-0.8px] text-ink">{plan?.name ?? data.plan}{plan ? <span className="text-[17px] font-normal text-neutral-500"> · ${plan.monthlyUsd}/month</span> : null}</p>
              <dl className="mt-4 divide-y divide-[#EEF1F4]">
                <Row label="Status" value={STATUS_TEXT[data.status] ?? data.status} />
                {plan ? <Row label="Accounts" value={`Up to ${plan.accounts}`} /> : null}
                {data.currentPeriodEnd ? <Row label={data.status === 'canceled' ? 'Ended' : 'Renews'} value={new Date(data.currentPeriodEnd).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })} /> : null}
                <Row label="Cloud machine" value={machine ? MACHINE_TEXT[machine.status] ?? machine.status : 'Not started'} />
              </dl>
            </div>
            {owner ? <Button variant="ink" shadow="hard" disabled={busy !== null} onClick={() => go('/billing/portal', 'portal')} className="h-11 rounded-xl px-5">{busy === 'portal' ? 'Opening…' : 'Change plan or payment method'}</Button> : null}
            {!machine && data.status === 'active' ? <p className="text-sm text-neutral-500">Your cloud machine starts from <Link to="/console/start" className="text-[#2B7FFF] hover:underline">Home</Link>.</p> : null}
          </div>
        )}
    </ConsoleLayout>
  )
}
