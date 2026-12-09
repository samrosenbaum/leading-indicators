'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithApprovalResponses } from 'ai';
import { useEffect, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import { NewPlayBanner, PlaysView } from '@/components/plays-view';
import { ToolPart } from '@/components/tool-parts';
import type { PlayWithMatches } from '@/lib/services/plays';
import type { LeadingIndicatorsUIMessage } from '@/lib/agent';
import type { Indicator, LeadingIndicatorSnapshot } from '@/lib/data/types';
import { fmt, money, paceLabel, pct } from '@/lib/format';

type Dashboard = {
  rep: { name: string; title: string; email: string };
  snapshot: LeadingIndicatorSnapshot;
  sources: { name: string; detail: string; on: boolean }[];
};

const SUGGESTIONS = [
  { ic: '📊', title: 'How am I doing this week?', sub: 'Every leading indicator against plan pace', prompt: 'How am I doing on my leading indicators this week?' },
  { ic: '🎯', title: 'Who should I reach out to?', sub: 'Top 5 accounts by signal, with the angle', prompt: 'Top 5 accounts I should reach out to this week, and what angle should I take?' },
  { ic: '✍️', title: 'Draft outreach for my #1 account', sub: 'Email + LinkedIn, ready to send', prompt: 'Draft me an email and a LinkedIn DM for my #1 account' },
  { ic: '💬', title: 'Open a Slack Connect channel', sub: 'One click, with a kickoff posted as you', prompt: 'Create a shared Slack channel with my top account and invite them' },
  { ic: '🏆', title: "What's working for top reps?", sub: 'Best sequences and habits to steal', prompt: "What's working in PG right now? What are the top reps doing differently?" },
  { ic: '🚀', title: 'Plays from new releases', sub: 'Built from #edp-announcements', prompt: 'Any new releases in #edp-announcements I can build PG plays around?' },
  { ic: '🛰️', title: 'Competitor news I can use', sub: 'Pricing changes, deprecations, launches', prompt: 'What competitor news can I use for outreach this week?' },
  { ic: '🗓️', title: 'Help me hit my number', sub: "A day-by-day plan to close this week's gap", prompt: 'Help me hit my number this week. Give me a plan.' },
];

const initials = (n: string) => n.split(' ').map((p) => p[0]).slice(0, 2).join('');

export default function Page() {
  const [input, setInput] = useState('');
  const [view, setView] = useState<'coach' | 'plays'>('coach');
  const [dash, setDash] = useState<Dashboard>();
  const scrollRef = useRef<HTMLDivElement>(null);
  const { messages, sendMessage, setMessages, stop, addToolApprovalResponse, status, error } = useChat<LeadingIndicatorsUIMessage>({
    transport: new DefaultChatTransport({ api: '/api/chat' }),
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  });

  useEffect(() => { fetch('/api/dashboard').then((r) => r.json()).then(setDash).catch(() => {}); }, []);
  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }); }, [messages]);

  const goHome = () => { stop(); setMessages([]); setInput(''); setView('coach'); scrollRef.current?.scrollTo({ top: 0 }); };
  const openPlays = () => { setView('plays'); scrollRef.current?.scrollTo({ top: 0 }); };
  const send = (text: string) => { if (text.trim() && status === 'ready') { setView('coach'); sendMessage({ text }); setInput(''); } };
  const runPlay = (p: PlayWithMatches) => send(`Run the "${p.name}" play on my matched accounts`);
  const s = dash?.snapshot;
  // Viewer's clock, read after mount so server and client render the same HTML.
  const [hour, setHour] = useState<number>();
  useEffect(() => setHour(new Date().getHours()), []);
  const greeting = hour === undefined ? 'Welcome back' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const weekLabel = s ? `${new Date(s.weekStart).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${new Date(new Date(s.weekEnd).getTime() - 2 * 86_400_000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : '';
  const repName = dash?.rep.name ?? '';
  const busy = status === 'submitted' || status === 'streaming';

  return (
    <div className="app">
      <aside className="sidebar">
        <button type="button" className="brand" onClick={goHome} title="Home"><span className="tri">▲</span><span className="slash">/</span>Leading Indicators</button>
        <nav className="nav">
          <a className={view === 'coach' ? 'active' : ''} href="#" onClick={(e) => { e.preventDefault(); goHome(); }}>✦ Coach</a>
          <a href="#">◷ My Week</a>
          <a href="#">◎ Accounts</a>
          <a className={view === 'plays' ? 'active' : ''} href="#" onClick={(e) => { e.preventDefault(); openPlays(); }}>⚡ Plays</a>
          <a href="#">↗ Leaderboard</a>
        </nav>
        <div>
          <div className="section-label">Connected sources</div>
          {dash?.sources.map((src) => (
            <div key={src.name} className="source"><span className={`dot ${src.on ? '' : 'off'}`} /><div>{src.name}<small>{src.detail}</small></div></div>
          ))}
          <div className="synced">Synced 2 min ago</div>
        </div>
        {dash && (
          <div className="rep">
            <div className="avatar">{initials(dash.rep.name)}</div>
            <div><div className="name">{dash.rep.name}</div><div className="title">{dash.rep.title}</div></div>
          </div>
        )}
      </aside>

      <div className="main">
        <div className="topbar">
          <div className="crumbs row">
            {(messages.length > 0 || view !== 'coach') && <button type="button" className="secondary home-btn" onClick={goHome}>← Home</button>}
            <span>Leading Indicators / <b>{view === 'plays' ? 'Plays' : 'Coach'}</b></span>
          </div>
          <div className="row"><span className="pill neutral">Week of {weekLabel}</span>{s && <span className="pill neutral">{s.quarter.label} · week {s.quarter.week} of {s.quarter.weeks}</span>}</div>
        </div>

        <div className="scroll" ref={scrollRef}>
          <div className="container">
            {view === 'plays' ? <PlaysView onRun={runPlay} /> : (<>
            <div className="greeting">
              <h1>{greeting}{repName ? `, ${repName.split(' ')[0]}` : ''}</h1>
              <p>{s ? headline(s) : ' '}</p>
            </div>

            {s && <Scorecard s={s} />}

            {messages.length === 0 && (
              <>
                <NewPlayBanner onView={openPlays} onRun={runPlay} />
                <p className="suggest-title">What do you want to work on?</p>
                <div className="suggestions">
                  {SUGGESTIONS.map((sg) => (
                    <button key={sg.title} className="suggestion" onClick={() => send(sg.prompt)}>
                      <span className="ic">{sg.ic}</span>
                      <div><b>{sg.title}</b><span>{sg.sub}</span></div>
                    </button>
                  ))}
                </div>
              </>
            )}

            {messages.map((m) => (
              <div key={m.id} className={`msg ${m.role}`}>
                {m.role === 'user' ? (
                  <div className="bubble">{m.parts.map((p, i) => (p.type === 'text' ? <p key={i}>{p.text}</p> : null))}</div>
                ) : (
                  <>
                    <div className="coach-icon">▲</div>
                    <div className="content prose">
                      {m.parts.map((part, i) =>
                        part.type === 'text' ? <Markdown key={i}>{part.text}</Markdown> : <ToolPart key={i} part={part} onApproval={addToolApprovalResponse} repName={repName} />,
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
            {status === 'submitted' && messages.at(-1)?.role === 'user' && (
              <div className="msg assistant"><div className="coach-icon">▲</div><div className="pending"><div className="spinner" />Thinking…</div></div>
            )}
            {error && <div className="card"><div className="card-body muted">Something went wrong: {error.message}</div></div>}
            </>)}
          </div>
        </div>

        <div className="composer">
          {messages.length > 0 && (
            <div className="quick-chips">
              {SUGGESTIONS.map((sg) => (
                <button key={sg.title} type="button" className="chip-btn" disabled={busy} onClick={() => send(sg.prompt)}>{sg.ic} {sg.title}</button>
              ))}
            </div>
          )}
          <form onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about your week, accounts, drafts, plays…" />
            <button type="submit" disabled={busy || !input.trim()}>Send ↵</button>
          </form>
          <div className="hint">Uses Index, Salesforce, Calendar, Snowflake, Outreach and Slack. Drafts are never sent without you.</div>
        </div>
      </div>
    </div>
  );
}

const ind = (s: LeadingIndicatorSnapshot, k: Indicator['key']) => s.indicators.find((i) => i.key === k)!;

function headline(s: LeadingIndicatorSnapshot) {
  const b = ind(s, 'firstMeetingsBooked');
  const short = Math.ceil(b.planByNow - b.week);
  if (s.elapsed < 0.08) return `New week. Plan pace is ${b.plan} first meetings booked by Friday. Let's get a fast start.`;
  if (short > 0) return `You've booked ${b.week} first meetings this week, ${short} behind plan pace. Let's fill next week's calendar.`;
  return `You're at or ahead of plan pace on first meetings booked. Let's keep it going.`;
}

/** Progress bar: fill = actual (plus still-booked) vs the full-week plan; tick = plan pace by now. */
function Meter({ i }: { i: Indicator }) {
  const scale = Math.max(i.plan, i.week + (i.scheduled ?? 0)) * 1.05;
  const w = (n: number) => `${Math.min(100, (n / scale) * 100)}%`;
  const showNow = i.scheduled === undefined && i.planByNow > 0 && i.planByNow < i.plan;
  return (
    <div className="meter" title={`Plan pace by now: ${fmt(i, i.planByNow)} · Full-week plan: ${fmt(i, i.plan)}${i.min ? ` · Commit minimum: ${fmt(i, i.min)}` : ''}`}>
      <i className={`fill ${i.pace}`} style={{ width: w(i.week) }} />
      {i.scheduled ? <i className="fill booked" style={{ left: w(i.week), width: w(i.scheduled) }} /> : null}
      {showNow && <b className="tick now" style={{ left: w(i.planByNow) }} />}
      <b className="tick plan" style={{ left: w(i.plan) }} />
    </div>
  );
}

function Kpi({ i, s, hero }: { i: Indicator; s: LeadingIndicatorSnapshot; hero?: boolean }) {
  const isCal = i.scheduled !== undefined;
  return (
    <div className="kpi">
      <div className="label">{i.label} <span className={`pill ${i.pace}`}>{paceLabel(i.pace)}</span></div>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div className="value">{fmt(i, i.week)}<small> / {fmt(i, i.plan)}</small></div>
        {hero && s.history && (
          <div className="trend" title="First meetings booked: last 4 weeks + this week">
            {[...s.history.map((h) => h.booked), i.week].map((m, k, arr) => (
              <div key={k} className={k === arr.length - 1 ? 'cur' : ''} style={{ height: `${(m / 14) * 100}%` }} />
            ))}
          </div>
        )}
      </div>
      <Meter i={i} />
      <div className="sub">
        {isCal ? `${i.week} held + ${i.scheduled} on calendar` : `Plan pace by now: ${fmt(i, i.planByNow)}`}
        {i.min ? ` · commit min ${fmt(i, i.min)}` : ''}
      </div>
    </div>
  );
}

function Scorecard({ s }: { s: LeadingIndicatorSnapshot }) {
  const q = s.quarter;
  const stage2 = ind(s, 'sqoToStage2');
  const total = ind(s, 'totalMeetings');
  const max = q.planBookings * 1.15;
  const ok = q.projectedPctOfQuota >= 1 ? 'ok' : 'warn';
  return (
    <>
      <div className="kpis">
        <Kpi s={s} hero i={ind(s, 'firstMeetingsBooked')} />
        <Kpi s={s} i={ind(s, 'firstMeetingsHeld')} />
        <Kpi s={s} i={ind(s, 'sqos')} />
        <Kpi s={s} i={ind(s, 'pipeline')} />
      </div>
      <div className="quarter">
        <div className="q-head">
          <span><b>{q.label} forecast</b> · week {q.week} of {q.weeks}</span>
          <span>Tracking to <b>{money(q.projectedBookings)}</b> of {money(q.quota)} commit (<b className={ok}>{pct(q.projectedPctOfQuota)}</b>) · plan {money(q.planBookings)}</span>
        </div>
        <div className="q-bar">
          <i className={ok} style={{ width: `${Math.min(100, (q.projectedBookings / max) * 100)}%` }} />
          <b style={{ left: `${(q.quota / max) * 100}%` }} title={`Commit ${money(q.quota)}`} />
          <b className="plan" style={{ left: `${(q.planBookings / max) * 100}%` }} title={`Plan ${money(q.planBookings)}`} />
        </div>
        <div className="q-foot">
          <span>SQO → Stage 2: <b>{pct(stage2.week)}</b> QTD (plan {pct(stage2.plan)})</span>
          <span>Total meetings: <b>{total.week + (total.scheduled ?? 0)}</b> this week incl. follow-ups (plan ~{total.plan})</span>
          {s.activity && <span>Outbound touches: <b>{s.activity.outboundTouches}</b> · reply rate <b>{pct(s.activity.replyRate)}</b></span>}
        </div>
      </div>
    </>
  );
}
