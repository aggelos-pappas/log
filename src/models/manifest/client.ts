import { GITHUB_ENDPOINT, HF_ENDPOINT, LOCAL_MODELS, LOCAL_PROVIDER } from './types'
import type { LocalModel, ModelFile, ModelKey, ReleaseTarget } from './types'

export function modelByKey(key: ModelKey, models: readonly LocalModel[] = LOCAL_MODELS): LocalModel {
  const found = models.find((m) => m.key === key)
  if (!found) throw new Error(`no local model ${key} in the models manifest`)
  return found
}

export function localRunAttrs(model: string): { provider: typeof LOCAL_PROVIDER; model: string } {
  return { provider: LOCAL_PROVIDER, model }
}

export function localModelOf(id: string, models: readonly LocalModel[] = LOCAL_MODELS): LocalModel | null {
  return models.find((m) => m.id === id) ?? null
}

export function revisionOf(id: string, models: readonly LocalModel[] = LOCAL_MODELS): string {
  return models.find((m) => m.id === id)?.revision ?? 'main'
}

export function pipSpecOf(model: LocalModel): string {
  return `${model.id}==${model.revision}`
}

export function pipSpecs(models: readonly LocalModel[] = LOCAL_MODELS): string[] {
  return models.filter((m) => m.source === 'pip').map(pipSpecOf)
}

export function shortRevision(revision: string): string {
  return /^[0-9a-f]{40}$/.test(revision) ? revision.slice(0, 7) : revision
}

export function modelPin(model: Pick<LocalModel, 'id' | 'revision'>): string {
  return `${model.id}@${model.revision}`
}

export function modelPins(models: readonly LocalModel[] = LOCAL_MODELS): string[] {
  return models.map(modelPin)
}

export function releaseTarget(platform: string = process.platform, arch: string = process.arch): ReleaseTarget | null {
  const found = `${platform}${arch.charAt(0).toUpperCase()}${arch.slice(1)}`
  return (['win32X64', 'win32Arm64', 'darwinArm64', 'darwinX64', 'linuxX64', 'linuxArm64'] as const).find((t) => t === found) ?? null
}

export function filesFor(model: LocalModel, target: ReleaseTarget | null = releaseTarget()): ModelFile[] {
  return model.files.filter((f) => !f.target || f.target === target)
}

export function bytesFor(model: LocalModel, target: ReleaseTarget | null = releaseTarget()): number {
  return model.source === 'githubRelease' ? filesFor(model, target).reduce((sum, f) => sum + f.size, 0) : model.bytes
}

export function fileUrl(model: LocalModel, path: string, endpoint: string = process.env.HF_ENDPOINT?.trim() || HF_ENDPOINT): string {
  if (model.source === 'githubRelease') return `${GITHUB_ENDPOINT}/${model.id}/releases/download/${model.revision}/${path}`
  return `${endpoint.replace(/\/+$/, '')}/${model.id}/resolve/${model.revision}/${path}`
}

export function megabytes(bytes: number): string {
  return bytes >= 1e6 ? `${Math.round(bytes / 1e6)} MB` : bytes > 0 ? `${Math.max(1, Math.round(bytes / 1e3))} kB` : 'a pip package'
}
