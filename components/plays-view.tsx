'use client';

import { useEffect, useMemo, useState } from 'react';
import type { PlayWithMatches } from '@/lib/services/plays';
import type { PlaySourceKind } from '@/lib/data/plays';

type Stats = { slackThreads: number; meetingNotes: number; salesforceActivities: number; outreachSequences: number; updatedHoursAgo: number };

export const SOURCE_ICON: Record<PlaySourceKind, string> = { slack: '💬', notes: '📝', salesforce: '☁️', outreach: '📨', gong: '🎧' };
const pct = (n: number) => `${Math.round(n * 100)}%`;
const money = (n: number) => (n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(1)}M` : `$${Math.round(n / 1000)}k`);
const initials = (n: string) => n.split(' ').map((p) => p[0]).slice(0, 2).join('');
const GRADIENTS = ['#7928ca,#ff0080', '#0070f3,#00dfd8', '#f5a623,#f81ce5', '#10b981,#0070f3', '#ff4d4d,#f9cb28', '#6366f1,#a855f7'];
const avatarBg = (n: string) => `linear-gradient(135deg, ${GRADIENTS[[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % GRADIENTS.length]})`;
const ago = (d: number) => (d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d}d ago`);

export function usePlays() {
  const [data, setData] = useState<{ plays: PlayWithMatches[]; stats: Stats }>();
  useEffect(() => { fetch('/api/plays').then((r) => r.json()).then(setData).catch(() => {}); }, []);
  return data;
}

export function PlaysView({ onRun }: { onRun: (play: PlayWithMatches) => void }) {
  const data = usePlays();
  const [tab, setTab] = useState<'mine' | 'trending' | 'all'>('mine');
  const [open, setOpen] = useState<string>();
  const [toast, setToast] = useState<string>();
  const plays = useMemo(() => {
    const all = data?.plays ?? [];
    if (tab === 'mine') return all.filter((p) => p.matches.length || p.appliesToAllReplies);
    if (tab === 'trending') return all.filter((p) => p.status).sort((a, b) => b.proof.meetings30d - a.proof.meetings30d);
    return [...all].sort((a, b) => b.proof.meetings30d - a.proof.meetings30d);
  }, [data, tab]);
  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(undefined), 1800); };

  if (!data) return <div className="pending"><div className="spinner" />Loading plays…</div>;
  const s = data.stats;
  const matchCount = data.plays.filter((p) => p.matches.length).length;

  return (
    <>
      <div className="greeting">
        <h1>Plays</h1>
        <p>What's working across GTM, found automatically in Slack, team meeting notes, call recordings, Salesforce and Outreach. Every play is matched to your book, so running one takes a click.</p>
      </div>

      <div className="mined">
        <div><b>{s.slackThreads}</b><span>Slack win threads</span></div>
        <div><b>{s.meetingNotes}</b><span>team meeting notes</span></div>
        <div><b>{s.salesforceActivities.toLocaleString()}</b><span>Salesforce activities</span></div>
        <div><b>{s.outreachSequences}</b><span>Outreach sequences</span></div>
        <div className="arrow">→</div>
        <div className="result"><b>{data.plays.length} plays</b><span>{matchCount} match your accounts · updated {s.updatedHoursAgo}h ago</span></div>
      </div>

      <div className="tabs">
        {([['mine', `For your book (${data.plays.filter((p) => p.matches.length || p.appliesToAllReplies).length})`], ['trending', 'Trending'], ['all', 'All plays']] as const).map(([k, label]) => (
          <button key={k} type="button" className={`tab ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {plays.map((p) => {
        const expanded = open === p.id;
        const lift = p.proof.replyRate / p.proof.baselineReplyRate;
        return (
          <div key={p.id} className={`card play ${expanded ? 'expanded' : ''}`}>
            <button type="button" className="play-head" onClick={() => setOpen(expanded ? undefined : p.id)}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="row" style={{ gap: 6 }}>
                  <span className="chip">{p.category}</span>
                  {p.status === 'new' && <span className="pill blue">New this week</span>}
                  {p.status === 'trending' && <span className="pill held">↑ Trending</span>}
                </div>
                <div className="play-title">{p.name}</div>
                <div className="muted" style={{ fontSize: 13 }}>{p.summary}</div>
              </div>
              <div className="play-proof">
                <div><b>{p.proof.meetings30d}</b><span>meetings / 30d</span></div>
                <div><b>{pct(p.proof.replyRate)}</b><span>{lift.toFixed(1)}x baseline</span></div>
                <div><b>{money(p.proof.pipeline)}</b><span>pipeline</span></div>
              </div>
            </button>
            <div className="play-meta">
              <div className="row" style={{ gap: 4 }}>
                <div className="avatars">{p.usedBy.slice(0, 4).map((n) => <span key={n} className="avatar sm" title={n} style={{ background: avatarBg(n) }}>{initials(n)}</span>)}</div>
                <span className="faint">{p.proof.reps} reps on {p.proof.teams} teams</span>
              </div>
              <div className="row" style={{ gap: 6 }}>
                {p.appliesToAllReplies ? <span className="faint">Runs on any reply</span> : p.matches.length ? (
                  <><span className="faint">Fits</span>{p.matches.map((m) => <span key={m.id} className="chip strong">{m.name}</span>)}</>
                ) : <span className="faint">No matches in your book yet</span>}
              </div>
            </div>
            {expanded && (
              <div className="play-body">
                <div className="play-grid">
                  <div>
                    <div className="h">When to run it</div>
                    <p>{p.whenToRun}</p>
                    <div className="h">The play</div>
                    <ol className="steps">{p.steps.map((st, i) => <li key={i}><span className="chip">{st.day}</span><b>{st.channel}</b> {st.action}</li>)}</ol>
                    {p.matches.length > 0 && (
                      <>
                        <div className="h">Why it fits your accounts</div>
                        <ul className="fits">{p.matches.map((m) => <li key={m.id}><b>{m.name}:</b> {m.reason}</li>)}</ul>
                      </>
                    )}
                  </div>
                  <div>
                    <blockquote>“{p.quote.text}”<cite>{p.quote.author} · {p.quote.where}</cite></blockquote>
                    <div className="h">Template</div>
                    <div className="tpl">{p.template.subject && <div><b>Subject:</b> {p.template.subject}</div>}{p.template.body}</div>
                    <div className="h">Found in</div>
                    {p.sources.map((src, i) => (
                      <div key={i} className="src-row"><span>{SOURCE_ICON[src.kind]}</span><div><b>{src.label}</b> <span className="faint">· {ago(src.daysAgo)}</span><div className="muted">{src.detail}</div></div></div>
                    ))}
                  </div>
                </div>
              </div>
            )}
            <div className="card-foot">
              <button type="button" className="linkish" onClick={() => setOpen(expanded ? undefined : p.id)}>{expanded ? 'Hide details' : 'See the play, template and sources'}</button>
              <div className="row">
                <button type="button" className="secondary" onClick={async () => { await navigator.clipboard.writeText(p.template.body); flash('Template copied'); }}>Copy template</button>
                <button type="button" className="secondary" onClick={() => flash('Shared to #startups-greenfield')}>Share to team</button>
                <button type="button" disabled={!p.matches.length && !p.appliesToAllReplies} onClick={() => onRun(p)}>
                  {p.appliesToAllReplies ? 'How to run it' : `Run on ${p.matches.length} account${p.matches.length === 1 ? '' : 's'} →`}
                </button>
              </div>
            </div>
          </div>
        );
      })}
      {toast && <div className="toast">{toast}</div>}
    </>
  );
}

/** Banner on the Coach home: the newest play that matches the rep's book. */
export function NewPlayBanner({ onView, onRun }: { onView: () => void; onRun: (p: PlayWithMatches) => void }) {
  const data = usePlays();
  const p = data?.plays.find((x) => x.status === 'new' && x.matches.length);
  if (!p) return null;
  return (
    <div className="banner">
      <div className="ricon" style={{ background: '#ebf5ff' }}>✨</div>
      <div style={{ flex: 1 }}>
        <div><b>New play spreading this week:</b> {p.name}</div>
        <div className="muted" style={{ fontSize: 13 }}>{p.proof.reps} reps booked {p.proof.meetings30d} meetings with it ({Math.round(p.proof.replyRate * 100)}% reply). Fits <b>{p.matches.map((m) => m.name).join(', ')}</b> in your book.</div>
      </div>
      <button type="button" className="secondary" onClick={onView}>View plays</button>
      <button type="button" onClick={() => onRun(p)}>Run it</button>
    </div>
  );
}
