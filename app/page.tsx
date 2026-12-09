'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithApprovalResponses } from 'ai';
import { useEffect, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import { NewPlayBanner, PlaysView } from '@/components/plays-view';
import { ToolPart } from '@/components/tool-parts';
import type { PlayWithMatches } from '@/lib/services/plays';
import type { LeadingIndicatorsUIMessage } from '@/lib/agent';
import type { LeadingIndicatorSnapshot } from '@/lib/data/types';

type Dashboard = {
  rep: { name: string; title: string; email: string };
  snapshot: LeadingIndicatorSnapshot;
  sources: { name: string; detail: string; on: boolean }[];
};

const SUGGESTIONS = [
  { ic: '📊', title: 'How am I doing this week?', sub: 'Meetings against your goal and your pace', prompt: 'How am I doing on my leading indicators this week?' },
  { ic: '🎯', title: 'Who should I reach out to?', sub: 'Top 5 accounts by signal, with the angle', prompt: 'Top 5 accounts I should reach out to this week, and what angle should I take?' },
  { ic: '✍️', title: 'Draft outreach for my #1 account', sub: 'Email + LinkedIn, ready to send', prompt: 'Draft me an email and a LinkedIn DM for my #1 account' },
  { ic: '💬', title: 'Open a Slack Connect channel', sub: 'One click, with a kickoff posted as you', prompt: 'Create a shared Slack channel with my top account and invite them' },
  { ic: '🏆', title: "What's working for top reps?", sub: 'Best sequences and habits to steal', prompt: "What's working in PG right now? What are the top reps doing differently?" },
  { ic: '🚀', title: 'Plays from new releases', sub: 'Built from #edp-announcements', prompt: 'Any new releases in #edp-announcements I can build PG plays around?' },
  { ic: '🛰️', title: 'Competitor news I can use', sub: 'Pricing changes, deprecations, launches', prompt: 'What competitor news can I use for outreach this week?' },
  { ic: '🗓️', title: 'Help me get to 10 this week', sub: 'A day-by-day plan to close the gap', prompt: 'Help me get to 10 meetings this week. Give me a plan.' },
];

const money = (n: number) => `$${Math.round(n / 1000)}k`;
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
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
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
          <div className="row"><span className="pill neutral">Week of {weekLabel}</span><span className="pill neutral">Goal: {s?.goal ?? 10} meetings</span></div>
        </div>

        <div className="scroll" ref={scrollRef}>
          <div className="container">
            {view === 'plays' ? <PlaysView onRun={runPlay} /> : (<>
            <div className="greeting">
              <h1>{greeting}{repName ? `, ${repName.split(' ')[0]}` : ''}</h1>
              <p>{s ? (s.gap ? `You're ${s.gap} meetings short of your goal this week. Let's close the gap.` : `You're at goal. Let's build next week.`) : ' '}</p>
            </div>

            {s && (
              <div className="kpis">
                <div className="kpi">
                  <div className="label">Meetings this week <span className={`pill ${s.pace}`}>{s.pace.replace('-', ' ')}</span></div>
                  <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
                    <div className="value">{s.projected}<small> / {s.goal}</small></div>
                    <div className="trend" title="Last 4 weeks + this week">
                      {[...(s.history ?? []).map((h) => h.meetings), s.projected].map((m, i, arr) => (
                        <div key={i} className={i === arr.length - 1 ? 'cur' : ''} style={{ height: `${(m / 12) * 100}%` }} />
                      ))}
                    </div>
                  </div>
                  <div className="slots">{Array.from({ length: s.goal }, (_, i) => <span key={i} className={i < s.held ? 'held' : i < s.projected ? 'booked' : ''} />)}</div>
                  <div className="sub">{s.held} held · {s.scheduled} booked</div>
                </div>
                <div className="kpi"><div className="label">Pipeline generated</div><div className="value">{money(s.otherIndicators?.pipelineGenerated ?? 0)}</div><div className="sub">{s.otherIndicators?.newOpportunities} new opps this week</div></div>
                <div className="kpi"><div className="label">Outbound touches</div><div className="value">{s.otherIndicators?.outboundTouches}</div><div className="sub">this week · top reps ~180</div></div>
                <div className="kpi"><div className="label">Reply rate</div><div className="value">{Math.round((s.otherIndicators?.replyRate ?? 0) * 100)}%</div><div className="sub">top sequences 17–21%</div></div>
              </div>
            )}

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
