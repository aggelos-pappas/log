import { useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { BlockActions } from "../../../../../vendor/hermesGenui/web/src/host/actions.ts";
import { avatarColour } from "../../../../../vendor/hermesGenui/web/src/blocks/list/rowAvatar.ts";
import { peopleCardsCss } from "../../../../people/cards/cardsCss.ts";
import type { CardAction, CardNote, CardPerson, CardPlatform, CardStatus, PeopleBlock, PersonBlock, ReachOutBlock, ThreadBlock } from "../../../../people/cards/types.ts";

const LINE = { fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const LUCIDE: Record<string, ReactNode> = {
  clock: <g {...LINE}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></g>,
  follow: <g {...LINE}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="m16 11 2 2 4-4" /></g>,
  ring: <g {...LINE}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></g>,
  people: <g {...LINE}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></g>,
  about: <g {...LINE}><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></g>,
  history: <g {...LINE}><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></g>,
  notes: <g {...LINE}><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6M8 13h8M8 17h5" /></g>,
  runs: <g {...LINE}><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></g>,
  place: <g {...LINE}><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></g>,
  followers: <g {...LINE}><path d="M3 3v18h18" /><path d="m7 15 4-4 3 3 5-6" /></g>,
  met: <g {...LINE}><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></g>,
  told: <g {...LINE}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></g>,
  money: <g {...LINE}><circle cx="12" cy="12" r="9" /><path d="M15 9.5a3 3 0 0 0-3-1.5c-1.7 0-3 .9-3 2s1.3 1.7 3 2 3 .9 3 2-1.3 2-3 2a3 3 0 0 1-3-1.5M12 6v2M12 16v2" /></g>,
  groups: <g {...LINE}><path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z" /><circle cx="7.5" cy="7.5" r="1" /></g>,
  file: <g {...LINE}><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5" /></g>,
};
const ICON_ALIAS: Record<string, string> = { role: "runs", team: "people", closeness: "ring", follows: "follow", website: "web", wants: "groups", promised: "told", common: "people" };

const BRAND: Record<CardPlatform, ReactNode> = {
  x: <path fill="currentColor" d="M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.4l-5.8-7.59-6.64 7.59H.47l8.6-9.83L0 1.15h7.59l5.24 6.93zm-1.29 19.5h2.04L6.49 3.24H4.3z" />,
  discord: <path fill="currentColor" d="M20.3 4.4A19.6 19.6 0 0 0 15.4 3l-.6 1.3a18 18 0 0 0-5.5 0L8.6 3a19.6 19.6 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18a19.8 19.8 0 0 0 6 3l1.3-2.1a12.7 12.7 0 0 1-2-1l.5-.4a14 14 0 0 0 12.1 0l.5.4c-.6.4-1.3.7-2 1L17.9 21a19.7 19.7 0 0 0 6-3c.5-5.1-.8-9.6-3.6-13.6zM8 15.3c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.2 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4zm8 0c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.2 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4z" />,
  instagram: <g fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="2.5" y="2.5" width="19" height="19" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" /></g>,
  slack: <g fill="currentColor"><rect x="9" y="2" width="4" height="9" rx="2" /><rect x="11" y="13" width="4" height="9" rx="2" /><rect x="2" y="11" width="9" height="4" rx="2" /><rect x="13" y="9" width="9" height="4" rx="2" /></g>,
  reddit: <g fill="currentColor"><circle cx="12" cy="13" r="8" /><circle cx="18.5" cy="5" r="1.8" /></g>,
  linkedin: <path fill="currentColor" d="M3 3h18v18H3zM7 10v7h2v-7zm1-3.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zM11 10v7h2v-3.8c0-1 .7-1.6 1.5-1.6s1.5.6 1.5 1.6V17h2v-4.2c0-2-1.3-3-2.9-3-1 0-1.7.5-2.1 1V10z" />,
  facebook: <path fill="currentColor" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z" />,
  gmail: <path fill="currentColor" d="M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L5.455 4.64 12 9.548l6.545-4.91 1.528-1.145C21.69 2.28 24 3.434 24 5.457z" />,
  web: <g fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9.5" /><path d="M2.5 12h19M12 2.5c2.6 2.7 3.8 6 3.8 9.5s-1.2 6.8-3.8 9.5c-2.6-2.7-3.8-6-3.8-9.5s1.2-6.8 3.8-9.5z" /></g>,
};

const isDark = () => typeof document !== "undefined" && (document.documentElement.classList.contains("dark") || document.documentElement.dataset.theme === "dark" || (document.documentElement.dataset.theme !== "light" && typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches === true));

function Icon({ name, size = 16, cls }: { name: string; size?: number; cls?: string }) {
  const key = ICON_ALIAS[name] ?? name;
  const body = LUCIDE[key] ?? (BRAND as Record<string, ReactNode>)[key] ?? LUCIDE.about;
  return <svg className={cls} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">{body}</svg>;
}

function Logo({ platform, size = 14 }: { platform: CardPlatform; size?: number }) {
  return <svg className={`lkpLogo ${platform}`} width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={platform === "x" ? "X" : platform}>{BRAND[platform]}</svg>;
}

function Avatar({ name, photo, size = "" }: { name: string; photo?: string; size?: "" | "lg" | "sm" }) {
  const letter = name.replace(/^@/, "").trim().charAt(0).toUpperCase() || "?";
  if (photo) return <span className={`lkpAv ${size}`}><img src={photo} alt="" /></span>;
  return <span className={`lkpAv ${size}`} style={{ background: avatarColour(name) }} aria-hidden="true">{letter}</span>;
}

function Status({ status }: { status: CardStatus }) {
  return <span className="lkpStatus"><span className={`lkpDot ${status.tone}`} />{status.label}</span>;
}

function Act({ action }: { action: CardAction }) {
  const { send } = useContext(BlockActions);
  return <button type="button" className="lkpBtn" onClick={() => (action.run ? send(action.run) : undefined)}>{action.label}</button>;
}

function Shell({ children, cls = "" }: { children: ReactNode; cls?: string }) {
  return (
    <div className={`lkp ${isDark() ? "dark" : ""}`}>
      <style>{peopleCardsCss()}</style>
      <div className={`lkpFrame ${cls}`}>{children}</div>
    </div>
  );
}

function Head({ person }: { person: CardPerson }) {
  return (
    <div className="lkpHead">
      <Avatar name={person.name} photo={person.photo} size="lg" />
      <div style={{ minWidth: 0 }}>
        <h3 className="lkpName">{person.name}</h3>
        {person.line ? <div className="lkpSub">{person.line}</div> : null}
      </div>
      {person.platforms?.length ? (
        <div className="lkpIcons">{person.platforms.map((p, i) => <span key={`${p.platform}-${i}`} className="lkpIb" title={p.handle ?? p.platform}><Logo platform={p.platform} /></span>)}</div>
      ) : null}
    </div>
  );
}

function About({ about }: { about: NonNullable<PersonBlock["about"]> }) {
  return (
    <>
      {about.fields?.length ? (
        <div className="lkpSect">
          <dl className="lkpFields">
            {about.fields.map((f, i) => [
              <dt key={`t${i}`}><Icon name={f.kind} cls={`lkpChipIcon ${f.kind}`} size={24} />{f.label}</dt>,
              <dd key={`d${i}`}>{f.value}</dd>,
            ])}
          </dl>
          {about.note && !about.bio ? <div className="lkpNoteLine">{about.note}</div> : null}
        </div>
      ) : null}
      {about.bio ? (
        <div className="lkpSect">
          <div className="lkpSh">Bio</div>
          <div className="lkpBio">“{about.bio.text}”</div>
          <div className="lkpSrc">{about.bio.platform ? <Logo platform={about.bio.platform} /> : null}{[about.bio.source, about.bio.when].filter(Boolean).join(", ")}</div>
        </div>
      ) : null}
      {about.post ? (
        <div className="lkpSect">
          <div className="lkpSh">Latest post</div>
          <div className="lkpPost">
            <div className="lkpSrc">{about.post.platform ? <Logo platform={about.post.platform} /> : null}{about.post.when ?? about.post.source}</div>
            {about.post.text}
          </div>
        </div>
      ) : null}
    </>
  );
}

function History({ history }: { history: NonNullable<PersonBlock["history"]> }) {
  return (
    <>
      {history.summary ? <p className="lkpSum">{history.summary}</p> : null}
      {history.groups.map((g, gi) => (
        <div key={`${g.label}-${gi}`}>
          <div className="lkpGroup">{g.label}{g.ago ? <span>{g.ago}</span> : null}</div>
          <ol className="lkpHl">
            {g.items.map((it, i) => {
              const kind = it.next ? "next" : it.gap ? "gap" : it.platform ?? "";
              return (
                <li key={i} className={`lkpH ${it.mine ? "mine" : ""} ${it.gap ? "gap" : ""}`}>
                  <span className={`lkpHi ${kind}`}>{it.next ? <Icon name="clock" size={12} /> : it.platform ? <Logo platform={it.platform} size={12} /> : null}</span>
                  <div className="lkpHb">
                    <div className="lkpHt"><span>{it.who ? <b>{it.who} </b> : null}{it.did}</span>{it.when ? <time className={it.late ? "late" : ""}>{it.when}</time> : null}</div>
                    {it.quote ? <div className="lkpQ">{it.quote}</div> : null}
                    {it.files?.length || it.tag ? (
                      <div className="lkpHc">
                        {(it.files ?? []).map((f) => <span key={f} className="lkpFile"><Icon name="file" size={12} />{f}</span>)}
                        {it.tag ? <span className="lkpOut">{it.tag}</span> : null}
                      </div>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </>
  );
}

function Notes({ notes }: { notes: CardNote[] }) {
  return (
    <>
      {notes.map((n, ni) => (
        <div key={`${n.kind}-${ni}`} className="lkpSect">
          <div className="lkpSh"><Icon name={n.kind} cls={`lkpChipIcon ${n.kind}`} size={24} />{n.title}</div>
          {n.groups?.length ? (
            <div className="lkpGroups">{n.groups.map((g) => <span key={g.name}><i style={g.color ? { background: g.color } : undefined} />{g.name}</span>)}</div>
          ) : (
            <ul className="lkpNl">
              {(n.items ?? []).map((it, i) => (
                <li key={i}>
                  <div className="lkpNx">{it.text}{it.amount ? <span className={`lkpAmt ${it.open ? "open" : ""}`}>{it.amount}</span> : null}</div>
                  {it.when || it.platform ? <div className="lkpNw">{it.platform ? <Logo platform={it.platform} size={12} /> : null}{it.when}</div> : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </>
  );
}

const noteCount = (notes: CardNote[]) => notes.reduce((sum, n) => sum + (n.groups?.length ?? n.items?.length ?? 0), 0);
const historyCount = (history: NonNullable<PersonBlock["history"]>) => history.groups.reduce((sum, g) => sum + g.items.filter((i) => !i.next && !i.gap).length, 0);

export function PersonCard({ block }: { block: PersonBlock }) {
  const tabs: { key: "about" | "history" | "notes"; label: string; count?: number; body: ReactNode }[] = [];
  if (block.about && (block.about.fields?.length || block.about.bio || block.about.post || block.about.note)) tabs.push({ key: "about", label: "About", body: <About about={block.about} /> });
  if (block.history) tabs.push({ key: "history", label: "History", count: historyCount(block.history), body: <History history={block.history} /> });
  if (block.notes?.length) tabs.push({ key: "notes", label: "Notes", count: noteCount(block.notes), body: <Notes notes={block.notes} /> });
  const [open, setOpen] = useState(tabs.find((t) => t.key === block.tab)?.key ?? tabs[0]?.key);
  const current = tabs.find((t) => t.key === open) ?? tabs[0];
  return (
    <Shell cls="lkpPerson">
      <Head person={block.person} />
      {block.sparse ? (
        <div className="lkpSparse">{block.sparse}{block.why?.action ? <Act action={block.why.action} /> : null}</div>
      ) : (
        <>
          {block.why ? (
            <div className="lkpWhy">
              <div><small>Why now</small><b>{block.why.title}</b>{block.why.detail ? <span>{block.why.detail}</span> : null}</div>
              {block.why.action ? <Act action={block.why.action} /> : null}
            </div>
          ) : block.gap ? <div className="lkpGap">{block.gap}</div> : null}
          {block.facts?.length ? (
            <div className="lkpFacts">
              {block.facts.map((f, i) => (
                <span key={i} className={`lkpFact ${f.icon ?? ""}`}>{f.status ? <Status status={f.status} /> : <>{f.icon ? <Icon name={f.icon} /> : null}{f.text}</>}</span>
              ))}
            </div>
          ) : null}
          {tabs.length ? (
            <>
              <div className="lkpTabs" role="tablist">
                {tabs.map((t) => (
                  <button key={t.key} type="button" role="tab" className="lkpTab" aria-selected={t.key === current?.key} onClick={() => setOpen(t.key)}>
                    <Icon name={t.key} />{t.label}{t.count !== undefined ? <b>{t.count}</b> : null}
                  </button>
                ))}
              </div>
              <div className="lkpPane" role="tabpanel">{current?.body}</div>
            </>
          ) : null}
        </>
      )}
    </Shell>
  );
}

function PeopleRow({ person }: { person: PeopleBlock["people"][number] }) {
  const { send } = useContext(BlockActions);
  const body = (
    <>
      <Avatar name={person.name} photo={person.photo} />
      <span style={{ minWidth: 0 }}>
        <span className="lkpRowName"><span>{person.name}</span>{(person.platforms ?? []).slice(0, 3).map((p, i) => <Logo key={i} platform={p.platform} size={12} />)}</span>
        {person.line ? <span className="lkpRowLine" style={{ display: "block" }}>{person.line}</span> : null}
      </span>
      <span className="lkpRowEnd">{person.when ?? ""}{person.status ? <Status status={person.status} /> : null}</span>
    </>
  );
  if (person.run) {
    const run = person.run;
    return <button type="button" className="lkpRow" title={run} onClick={() => send(run)}>{body}</button>;
  }
  return <div className="lkpRow">{body}</div>;
}

export function PeopleList({ block }: { block: PeopleBlock }) {
  return (
    <Shell cls="lkpList">
      {block.title || block.filters?.length ? (
        <div className="lkpListHead">
          {block.title ? <div className="lkpListTitle"><b>{block.title}</b><span>{block.count ?? `${block.people.length} people`}</span></div> : null}
          {block.filters?.length ? <div className="lkpFilters">{block.filters.map((f) => <span key={f.label} className={`lkpFilter ${f.on ? "on" : ""}`}>{f.label}</span>)}</div> : null}
        </div>
      ) : null}
      <ul className="lkpRows">{block.people.map((p, i) => <li key={`${p.name}-${i}`}><PeopleRow person={p} /></li>)}</ul>
    </Shell>
  );
}

export function ReachOut({ block }: { block: ReachOutBlock }) {
  return (
    <div className={`lkp ${isDark() ? "dark" : ""}`}>
      <style>{peopleCardsCss()}</style>
      {block.title ? <div className="lkpListTitle" style={{ padding: "0 4px 12px" }}><b>{block.title}</b></div> : null}
      <div className="lkpReach">
        {block.cards.map((c, i) => (
          <div key={`${c.name}-${i}`} className="lkpCard">
            <Avatar name={c.name} photo={c.photo} />
            <div className="lkpCardBody">
              {c.tag ? <span className={`lkpTag ${c.tag.tone}`}>{c.tag.label}</span> : null}
              <p><b>{c.name}</b> {c.says}</p>
              {c.meta ? <div className="lkpCardMeta">{c.platform ? <Logo platform={c.platform} size={12} /> : null}<span>{c.meta}</span></div> : null}
              <span className="lkpGrow" />
              {c.action ? <Act action={c.action} /> : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Thread({ block }: { block: ThreadBlock }) {
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [block.messages.length]);
  const showWho = new Set(block.messages.filter((m) => !m.mine && m.who).map((m) => m.who)).size > 1;
  const draft = block.draft;
  return (
    <Shell cls="lkpThread">
      <Head person={block.person} />
      <div className="lkpMsgs" ref={scroller}>
        {block.messages.map((m, i) => {
          const prev = block.messages[i - 1];
          const next = block.messages[i + 1];
          const newDay = Boolean(m.day) && m.day !== prev?.day;
          const joinsPrev = Boolean(prev) && !newDay && Boolean(prev?.mine) === Boolean(m.mine) && prev?.who === m.who;
          const joinsNext = Boolean(next) && (!next?.day || next.day === m.day) && Boolean(next?.mine) === Boolean(m.mine) && next?.who === m.who;
          return (
            <div key={i}>
              {newDay ? <div className="lkpDay"><span>{m.day}</span></div> : null}
              <div className={`lkpMsg ${m.mine ? "mine" : ""} ${joinsPrev ? "cont" : ""}`}>
                {showWho && !m.mine && m.who && !joinsPrev ? <div className="lkpWho">{m.who}</div> : null}
                <div className="lkpBub">
                  {m.text ? <span>{m.text}</span> : null}
                  {m.files?.length ? <span className="lkpHc">{m.files.map((f) => <span key={f} className="lkpFile"><Icon name="file" size={12} />{f}</span>)}</span> : null}
                </div>
                {m.when && !joinsNext ? <time>{m.when}</time> : null}
              </div>
            </div>
          );
        })}
      </div>
      {draft ? (
        <div className="lkpDraft">
          <div className="lkpDraftHead">
            <small>{draft.label ?? "Proposed reply, not sent"}</small>
            {draft.score ? <span className={`lkpTag ${draft.pass === false ? "quiet" : "talking"}`}>{draft.score}</span> : null}
          </div>
          <div className="lkpDraftMsgs">{draft.lines.map((l, i) => <div key={i} className="lkpMsg mine draft"><div className="lkpBub">{l}</div></div>)}</div>
          {draft.actions?.length ? <div className="lkpDraftActs">{draft.actions.map((a) => <Act key={a.label} action={a} />)}</div> : null}
        </div>
      ) : null}
      {block.note ? <div className="lkpGap">{block.note}</div> : null}
    </Shell>
  );
}
