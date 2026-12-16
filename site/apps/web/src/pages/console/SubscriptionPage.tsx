import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Button, Spinner, toast } from '@listeningkit/ui'
import { api, errorText, useBilling, useSelectedTeam, useWorkspaces, type PlanView, type WorkspaceView } from '@/lib/controlApi'
import { ConsoleLayout } from './ConsoleLayout'

const STATUS_TEXT: Record<string, string> = {
  active: 'Active',
  pastDue: 'Payment due: your hosted workspace is paused until it is paid',
  canceled: 'Canceled: your hosted workspace is stopped',
  none: 'No plan yet',
}

const WORKSPACE_TEXT: Record<string, string> = {
  pending: 'Starting your machine',
  connecting: 'Connecting',
  ready: 'Running',
  offline: 'Offline',
  incompatible: 'Could not start',
  revoked: 'Removed',
}

export function SubscriptionPage() {
  const { team } = useSelectedTeam()
  const teamId = team?.id ?? null
  const billing = useBilling(teamId)
  const workspaces = useWorkspaces(teamId)
  const queryClient = useQueryClient()
  const [params] = useSearchParams()
  const [busy, setBusy] = useState<string | null>(null)
  const hosted = (workspaces.data ?? []).find((workspace) => workspace.provider === 'hosted' && workspace.status !== 'revoked') ?? null
  const owner = team?.role === 'owner'

  async function go(path: string, key: string, body?: unknown) {
    setBusy(key)
    try {
      const answer = await api<{ url: string }>(`/teams/${teamId}${path}`, { method: 'POST', body })
      window.location.assign(answer.url)
    } catch (error) {
      toast.error(errorText(error))
      setBusy(null)
    }
  }

  async function startHosted() {
    setBusy('hosted')
    try {
      await api<WorkspaceView>(`/teams/${teamId}/workspaces`, { method: 'POST', body: { provider: 'hosted' } })
      await queryClient.invalidateQueries({ queryKey: ['controlWorkspaces', teamId] })
    } catch (error) {
      toast.error(errorText(error))
    } finally {
      setBusy(null)
    }
  }

  if (billing.isLoading || !billing.data) {
    return (
      <ConsoleLayout title="Subscription" subtitle="Hosted log runs on its own machine for your team.">
        <Spinner className="min-h-0 py-16" label="Loading billing" />
      </ConsoleLayout>
    )
  }

  const view = billing.data
  const active = view.status === 'active'

  return (
    <ConsoleLayout title="Subscription" subtitle="Hosted log runs on its own machine for your team, always on, nothing to install.">
      {!view.available ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">Hosted log is not open on this service yet.</div>
      ) : (
        <div className="space-y-6">
          {params.get('checkout') === 'done' && !active ? <p className="rounded-xl bg-blue-50 px-4 py-3 text-sm text-blue-700">Payment received. Your plan turns on in a few seconds.</p> : null}
          {view.status !== 'none' ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm text-slate-500">Plan</p>
                  <p className="text-lg font-medium text-slate-900">{view.plans.find((plan) => plan.id === view.plan)?.name ?? view.plan}</p>
                  <p className="mt-1 text-sm text-slate-600">{STATUS_TEXT[view.status]}{view.currentPeriodEnd && active ? `, renews ${new Date(view.currentPeriodEnd).toLocaleDateString()}` : ''}</p>
                </div>
                {owner ? <Button variant="outline" disabled={busy !== null} onClick={() => go('/billing/portal', 'portal')}>Manage billing</Button> : null}
              </div>
            </section>
          ) : null}
          {active ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <p className="text-sm text-slate-500">Hosted workspace</p>
              {hosted ? (
                <p className="mt-1 text-sm text-slate-800">{WORKSPACE_TEXT[hosted.status] ?? hosted.status}{hosted.status === 'pending' || hosted.status === 'connecting' ? <Spinner className="ml-2 inline-block min-h-0 align-middle" label="" /> : null}</p>
              ) : (
                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <p className="text-sm text-slate-700">Your plan includes one always-on machine. Start it and it connects to this console by itself.</p>
                  <Button disabled={busy !== null || !owner} onClick={startHosted}>Start hosted workspace</Button>
                </div>
              )}
            </section>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {view.plans.map((plan: PlanView) => (
                <section key={plan.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6">
                  <p className="text-sm font-medium text-slate-900">{plan.name}</p>
                  <p className="mt-2 text-3xl font-medium text-slate-900">${plan.monthlyUsd}<span className="text-sm font-normal text-slate-500"> / month</span></p>
                  <p className="mt-2 text-sm text-slate-600">Up to {plan.accounts} accounts on one always-on machine.</p>
                  <Button className="mt-6" disabled={busy !== null || !owner} onClick={() => go('/billing/checkout', plan.id, { plan: plan.id })}>{busy === plan.id ? 'Opening checkout' : `Choose ${plan.name}`}</Button>
                </section>
              ))}
            </div>
          )}
          {!owner ? <p className="text-sm text-slate-500">Only the team owner can change the plan.</p> : null}
        </div>
      )}
    </ConsoleLayout>
  )
}
