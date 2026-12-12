import type { CSSProperties, ReactNode } from 'react'

export const GET_LOG_CARD_CLASS = 'mx-auto flex w-full max-w-3xl items-center gap-4 overflow-hidden rounded-3xl px-6 py-6 text-left text-white shadow-xl outline outline-1 outline-neutral-300 transition-all hover:scale-[1.01] hover:brightness-105 sm:gap-6 sm:px-8 sm:py-7 md:gap-8 md:rounded-[40px] md:px-10 md:py-8'

export const GET_LOG_CARD_STYLE: CSSProperties = { backgroundImage: 'linear-gradient(180deg, #117EFF -12.71%, #1E88FF 44.69%, #5EA7FF 102.1%)', boxShadow: 'inset 0 2px 30px #5EA7FF' }

export function GetLogCardContent({ logo, agent, platformLabel }: { logo: ReactNode; agent: string; platformLabel?: string }) {
  return <>
    <span className="pointer-events-none grid size-14 shrink-0 place-items-center opacity-95 sm:size-16 md:size-24">{logo}</span>
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-bold leading-snug text-white/90 sm:text-base md:text-xl">Get log for {agent}</span>
      <span className="mt-1.5 block text-xl font-black leading-tight sm:mt-2 sm:text-2xl md:text-3xl">Run your {platformLabel ?? 'social media'} marketing from {agent}</span>
    </span>
  </>
}
