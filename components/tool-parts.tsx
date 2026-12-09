'use client';

import { useEffect, useState } from 'react';
import { fmt, money, paceLabel, pct } from '@/lib/format';
import type { LeadingIndicatorsUIMessage } from '@/lib/agent';

type Part = LeadingIndicatorsUIMessage['parts'][number];
type ApprovalFn = (r: { id: string; approved: boolean }) => void;

const PENDING: Record<string, [string, string]> = {
  'tool-getLeadingIndicators': ['Pulling your Leading Indicators', 'Index · Leading Indicators dashboard'],
  'tool-getTopAccounts': ['Ranking your accounts by buying signal', 'Snowflake · signals + Salesforce'],
  'tool-getAccountDetail': ['Reading account signals and contacts', 'Snowflake + Salesforce'],
  'tool-presentDraft': ['Drafting outreach', 'Grounded in top Outreach sequences'],
  'tool-createSharedSlackChannel': ['Setting up Slack Connect', 'Slack'],
  'tool-getWhatsWorking': ['Analyzing sequences and top reps', 'Outreach + Index leaderboard'],
  'tool-getRecentReleases': ['Reading #edp-announcements', 'Slack'],
  'tool-getCompetitorNews': ['Scanning competitor news', 'Web search'],
  'tool-getIntegrationStatus': ['Checking data sources', ''],
  'tool-getPlays': ['Pulling proven plays', 'Slack wins · meeting notes · Salesforce · Outreach'],
  'tool-getPlayDetail': ['Loading the play and matching it to your book', 'Plays library'],
};
const DONE: Record<string, string> = {
  'tool-getAccountDetail': 'Read account signals, contacts and stack',
  'tool-getWhatsWorking': 'Analyzed 5 sequences and the rep leaderboard',
  'tool-getRecentReleases': 'Read #edp-announcements (last 14 days)',
  'tool-getCompetitorNews': 'Scanned news for 8 competitors',
};

export function Toast({ text }: { text?: string }) {
  return text ? <div className="toast">{text}</div> : null;
}

function useToast() {
  const [t, setT] = useState<string>();
  const show = (s: string) => { setT(s); setTimeout(() => setT(undefined), 1800); };
  return [t, show] as const;
}

const fmtDate = (iso: string) => new Date(iso).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'America/Los_Angeles' });
const fmtDay = (iso: string) => new Date(iso).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Los_Angeles' });
const nameFromEmail = (e: string) => e.split('@')[0].split('.').map((s) => s[0].toUpperCase() + s.slice(1)).join(' ');
const initials = (n: string) => n.split(' ').map((p) => p[0]).slice(0, 2).join('');

export function ToolPart({ part, onApproval, repName }: { part: Part; onApproval: ApprovalFn; repName: string }) {
  if (!part.type.startsWith('tool-')) return null;
  const p = part as Extract<Part, { type: `tool-${string}` }>;

  if (p.state === 'output-error') return <div className="done-step">⚠️ {p.errorText}</div>;
  if (p.state === 'output-denied') return <div className="done-step">✕ Cancelled</div>;

  switch (p.type) {
    case 'tool-getLeadingIndicators': {
      if (p.state !== 'output-available') break;
      const s = p.output;
      const q = s.quarter;
      return (
        <div className="card">
          <div className="card-head">
            <h3>Leading Indicators · this week</h3>
            <span className="faint">{q.label} week {q.week} of {q.weeks} · {Math.round(s.elapsed * 100)}% of the work week gone</span>
          </div>
          <table className="scorecard">
            <thead><tr><th>Indicator</th><th style={{ textAlign: 'right' }}>This week</th><th style={{ textAlign: 'right' }}>Plan by now</th><th style={{ textAlign: 'right' }}>Week plan / min</th><th style={{ textAlign: 'right' }}>QTD avg / wk</th><th></th></tr></thead>
            <tbody>
              {s.indicators.map((i) => (
                <tr key={i.key}>
                  <td style={{ fontWeight: 500 }}>{i.label}</td>
                  <td style={{ textAlign: 'right' }}>{fmt(i, i.week)}{i.scheduled ? <span className="faint"> +{i.scheduled} cal</span> : null}</td>
                  <td style={{ textAlign: 'right' }} className="muted">{i.unit === 'pct' ? '-' : fmt(i, i.planByNow)}</td>
                  <td style={{ textAlign: 'right' }} className="muted">{fmt(i, i.plan)}{i.min !== undefined ? ` / ${fmt(i, i.min)}` : ''}</td>
                  <td style={{ textAlign: 'right' }} className="muted">{i.unit === 'pct' ? `${fmt(i, i.week)} QTD` : i.qtdPerWeek !== undefined ? fmt(i, i.unit === 'usd' ? i.qtdPerWeek : Math.round(i.qtdPerWeek * 10) / 10) : '-'}</td>
                  <td style={{ textAlign: 'right' }}><span className={`pill ${i.pace}`}>{paceLabel(i.pace)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="card-body">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span>{q.label} forecast: <b>{money(q.projectedBookings)}</b> of {money(q.quota)} commit ({pct(q.projectedPctOfQuota)}) · plan {money(q.planBookings)}</span>
              <span className="faint">pipeline pace ÷ 3x coverage</span>
            </div>
          </div>
          {s.booked.length > 0 && (
            <>
              <div className="card-head" style={{ borderTop: '1px solid var(--border)' }}><h3>First meetings booked this week</h3><span className="faint">{s.booked.length} booked</span></div>
              <table>
                <tbody>
                  {s.booked.map((b) => (
                    <tr key={b.id}>
                      <td style={{ width: 120, whiteSpace: 'nowrap' }} className="muted">{fmtDay(b.bookedAt)}</td>
                      <td>{b.accountName}<div className="faint">{b.contact} · meeting {fmtDate(b.meetingAt)}</div></td>
                      <td style={{ textAlign: 'right' }}><span className="chip">{b.via}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          <div className="card-head" style={{ borderTop: '1px solid var(--border)' }}><h3>First meetings on the calendar</h3><span className="faint">{s.firstMeetings.filter((m) => m.status === 'held').length} held · {s.firstMeetings.filter((m) => m.status === 'scheduled').length} to go</span></div>
          <table>
            <tbody>
              {s.firstMeetings.map((m) => (
                <tr key={m.id}>
                  <td style={{ width: 120, whiteSpace: 'nowrap' }} className="muted">{fmtDay(m.start)}</td>
                  <td>{m.title}<div className="faint">{m.externalAttendees.join(', ')}</div></td>
                  <td style={{ textAlign: 'right' }}><span className={`pill ${m.status}`}>{m.status === 'scheduled' ? 'upcoming' : m.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="card-foot"><span>Source: Index · Leading Indicators dashboard</span><span>Plan: $600K/qtr pace, 109% of $550K commit</span></div>
        </div>
      );
    }
    case 'tool-getTopAccounts': {
      if (p.state !== 'output-available') break;
      const max = Math.max(...p.output.accounts.map((a) => a.score));
      return (
        <div className="card">
          <div className="card-head"><h3>Top accounts to reach this week</h3><span className="faint">ranked by signal strength × freshness</span></div>
          <table>
            <thead><tr><th style={{ width: 40 }}></th><th>Account</th><th>Strongest signal</th><th style={{ width: 100 }}>Score</th></tr></thead>
            <tbody>
              {p.output.accounts.map((a, i) => (
                <tr key={a.id}>
                  <td><div className="rank">{i + 1}</div></td>
                  <td style={{ minWidth: 170 }}>
                    <div style={{ fontWeight: 500 }}>{a.name}</div>
                    <div className="faint">{a.domain} · {a.segment}</div>
                    <div>{a.currentStack.map((s) => <span key={s} className="chip">{s}</span>)}</div>
                  </td>
                  <td className="muted">{a.topSignal}</td>
                  <td><div className="score"><div className="bar"><i style={{ width: `${(a.score / max) * 100}%` }} /></div>{a.score}</div></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="card-foot"><span>Source: Snowflake signals · Salesforce ownership</span><span>{p.output.accounts.length} of your accounts</span></div>
        </div>
      );
    }
    case 'tool-presentDraft': {
      if (p.state !== 'output-available') break;
      return <DraftCard d={p.output} />;
    }
    case 'tool-createSharedSlackChannel': {
      if (p.state === 'approval-requested') {
        return (
          <div className="card">
            <div className="card-head"><h3><SlackGlyph /> Create a Slack Connect channel with {p.input.accountName}?</h3><span className="pill blue">needs approval</span></div>
            <div className="compose-field"><label>Channel</label><span className="mono">#vercel-{p.input.accountName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}</span></div>
            <div className="compose-field"><label>Invite</label><span>{p.input.emails.join(', ')}</span></div>
            <div className="angle"><b>Kickoff, posted as you when they join:</b></div>
            <div className="compose-body">{p.input.kickoffMessage.replace('{{prospect}}', '@' + nameFromEmail(p.input.emails[0]))}</div>
            <div className="card-foot" style={{ justifyContent: 'flex-end' }}>
              <button className="secondary" onClick={() => onApproval({ id: p.approval.id, approved: false })}>Cancel</button>
              <button className="slack" onClick={() => onApproval({ id: p.approval.id, approved: true })}>Create &amp; invite</button>
            </div>
          </div>
        );
      }
      if (p.state === 'output-available') return <SlackPreview output={p.output} kickoff={p.input.kickoffMessage} repName={repName} />;
      break;
    }
    case 'tool-getWhatsWorking': {
      if (p.state !== 'output-available') break;
      return (
        <div className="card">
          <div className="card-head"><h3>Top Outreach sequences · last 30 days</h3><span className="faint">by reply rate</span></div>
          <table>
            <thead><tr><th>Sequence</th><th>Owner</th><th>Contacted</th><th>Reply</th><th>Meeting</th></tr></thead>
            <tbody>
              {p.output.sequences.map((s) => (
                <tr key={s.id}>
                  <td style={{ fontWeight: 500 }}>{s.name}<div className="faint">{s.stepsCount} steps · {s.persona}</div></td>
                  <td className="muted">{s.owner}</td>
                  <td className="muted">{s.prospectsContacted}</td>
                  <td><div className="score"><div className="bar"><i style={{ width: `${(s.replyRate / 0.25) * 100}%`, background: s.replyRate > 0.1 ? 'var(--green-solid)' : '#d4d4d4' }} /></div>{Math.round(s.replyRate * 100)}%</div></td>
                  <td>{(s.meetingRate * 100).toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="card-foot"><span>Source: Outreach · Index rep leaderboard</span></div>
        </div>
      );
    }
    case 'tool-getRecentReleases': {
      if (p.state !== 'output-available') break;
      return (
        <div className="card">
          <div className="card-head"><h3><SlackGlyph /> #edp-announcements</h3><span className="faint">last 14 days</span></div>
          {p.output.announcements.map((a) => (
            <div key={a.id} className="feed-item">
              <div className="ricon">📣</div>
              <div><div className="t">{a.author} <span className="faint">· {new Date(a.postedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span></div><div className="muted">{a.text}</div></div>
            </div>
          ))}
        </div>
      );
    }
    case 'tool-getCompetitorNews': {
      if (p.state !== 'output-available') break;
      return (
        <div className="card">
          <div className="card-head"><h3>Competitor watch</h3><span className="faint">scanned {Math.max(1, Math.round((Date.now() - new Date(p.output.scannedAt).getTime()) / 3_600_000))}h ago</span></div>
          {p.output.items.map((n, i) => (
            <div key={i} className="feed-item">
              <span className="chip" style={{ height: 'fit-content' }}>{n.competitor}</span>
              <div><div className="t">{n.headline}</div><div className="muted">{n.summary}</div></div>
            </div>
          ))}
        </div>
      );
    }
    case 'tool-getPlays': {
      if (p.state !== 'output-available') break;
      const mine = p.output.plays.filter((x) => x.matches.length).sort((a, b) => b.proof.meetings30d - a.proof.meetings30d);
      return (
        <div className="card">
          <div className="card-head"><h3>⚡ Proven plays that fit your book</h3><span className="faint">from {p.output.stats.slackThreads} Slack threads, {p.output.stats.meetingNotes} meeting notes, Salesforce + Outreach</span></div>
          <table>
            <thead><tr><th>Play</th><th>Meetings / 30d</th><th>Reply</th><th>Fits</th></tr></thead>
            <tbody>
              {mine.map((x) => (
                <tr key={x.id}>
                  <td style={{ fontWeight: 500 }}>{x.name}{x.status === 'new' && <span className="pill blue" style={{ marginLeft: 6 }}>new</span>}<div className="faint">{x.usedBy.slice(0, 3).join(', ')}</div></td>
                  <td>{x.proof.meetings30d}</td>
                  <td>{Math.round(x.proof.replyRate * 100)}% <span className="faint">vs {Math.round(x.proof.baselineReplyRate * 100)}%</span></td>
                  <td>{x.matches.map((m) => <span key={m.id} className="chip">{m.name}</span>)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    case 'tool-getPlayDetail': {
      if (p.state !== 'output-available' || 'error' in p.output) break;
      const play = p.output;
      return (
        <div className="card">
          <div className="card-head"><h3>⚡ Running play: {play.name}</h3><span className="pill held">{Math.round(play.proof.replyRate * 100)}% reply · {play.proof.meetings30d} meetings / 30d</span></div>
          <div className="card-body">
            <div className="row" style={{ gap: 6, marginBottom: 8 }}>
              <span className="faint">On:</span>{play.matches.length ? play.matches.map((m) => <span key={m.id} className="chip strong">{m.name}</span>) : <span className="faint">applies to any reply</span>}
            </div>
            <ol className="steps">{play.steps.map((st, i) => <li key={i}><span className="chip">{st.day}</span><b>{st.channel}</b> {st.action}{i === 0 && play.matches.length > 0 && <span className="pill blue" style={{ marginLeft: 6 }}>drafting now</span>}</li>)}</ol>
          </div>
          <div className="card-foot"><span>Found in: {play.sources.map((x) => x.label).join(' · ')}</span></div>
        </div>
      );
    }
    default:
      break;
  }
  if (p.state === 'output-available') {
    return DONE[p.type] ? <div className="done-step">✓ {DONE[p.type]}</div> : null;
  }
  const [label, src] = PENDING[p.type] ?? ['Working', ''];
  return <div className="pending"><div className="spinner" />{label}…{src && <span className="src">{src}</span>}</div>;
}

function DraftCard({ d }: { d: { accountName: string; channel: 'email' | 'linkedin' | 'slack'; to: { name: string; title?: string; email?: string }; subject?: string; body: string; angle: string; mailto?: string } }) {
  const [toast, show] = useToast();
  const [added, setAdded] = useState(false);
  const full = d.subject ? `Subject: ${d.subject}\n\n${d.body}` : d.body;
  const gmail = d.to.email ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(d.to.email)}&su=${encodeURIComponent(d.subject ?? '')}&body=${encodeURIComponent(d.body)}` : undefined;
  return (
    <div className="card">
      <div className="card-head">
        <h3>{d.channel === 'email' ? '✉️ Email' : '💼 LinkedIn message'} · {d.accountName}</h3>
        <span className="pill held">ready to send</span>
      </div>
      <div className="angle"><b>Angle:</b> {d.angle}</div>
      <div className="compose-field"><label>To</label><span>{d.to.name}{d.to.title ? `, ${d.to.title}` : ''}{d.to.email && <span className="faint"> &lt;{d.to.email}&gt;</span>}</span></div>
      {d.subject && <div className="compose-field"><label>Subject</label><span style={{ fontWeight: 500 }}>{d.subject}</span></div>}
      <div className="compose-body">{d.body}</div>
      <div className="card-foot">
        <span>{d.body.split(/\s+/).length} words</span>
        <div className="row">
          <button className="secondary" onClick={async () => { await navigator.clipboard.writeText(full); show('Copied to clipboard'); }}>Copy</button>
          {d.channel === 'email' && <button className="secondary" disabled={added} onClick={() => { setAdded(true); show(`Added ${d.to.name.split(' ')[0]} to Outreach sequence`); }}>{added ? 'Added to Outreach ✓' : 'Add to Outreach'}</button>}
          {gmail ? <a className="btn" href={gmail} target="_blank" rel="noreferrer">Open in Gmail</a> : <a className="btn" href="https://www.linkedin.com/messaging/" target="_blank" rel="noreferrer">Open LinkedIn</a>}
        </div>
      </div>
      <Toast text={toast} />
    </div>
  );
}

function SlackPreview({ output, kickoff, repName }: { output: { channelName: string; invited: string[] }; kickoff: string; repName: string }) {
  const [stage, setStage] = useState(0); // 0 invited, 1 accepted, 2 typing, 3 posted
  useEffect(() => {
    const t = [setTimeout(() => setStage(1), 3500), setTimeout(() => setStage(2), 4700), setTimeout(() => setStage(3), 6200)];
    return () => t.forEach(clearTimeout);
  }, []);
  const email = output.invited[0];
  const prospect = nameFromEmail(email);
  const company = email.split('@')[1].split('.')[0];
  const now = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const parts = kickoff.split('{{prospect}}');
  return (
    <div className="slack-win">
      <div className="slack-bar"><b># {output.channelName}</b><span style={{ opacity: 0.8, fontSize: 12 }}>Slack Connect · Vercel ↔ {company}</span></div>
      <div className="slack-msgs">
        <div className="slack-sys">✉️ Slack Connect invitation sent to <b>{email}</b></div>
        {stage >= 1 && <div className="slack-sys" style={{ animation: 'fade .4s' }}><div className="avatar sm prospect">{initials(prospect)}</div><b>{prospect}</b> accepted the invitation and joined #{output.channelName}</div>}
        {stage === 2 && <div className="typing">{repName} is typing…</div>}
        {stage >= 3 && (
          <div className="slack-msg">
            <div className="avatar">{initials(repName)}</div>
            <div>
              <div className="who">{repName}<span className="when">{now}</span></div>
              <div className="txt">{parts.map((s, i) => <span key={i}>{s}{i < parts.length - 1 && <span className="mention">@{prospect}</span>}</span>)}</div>
            </div>
          </div>
        )}
      </div>
      <div className="card-foot">
        <span>{stage < 3 ? 'Waiting for them to join. Your kickoff posts automatically.' : 'Kickoff posted as you ✓'}</span>
        <a className="btn secondary" href="https://slack.com/" target="_blank" rel="noreferrer">Open in Slack</a>
      </div>
    </div>
  );
}

function SlackGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 122.8 122.8" aria-hidden>
      <path d="M25.8 77.6c0 7.1-5.8 12.9-12.9 12.9S0 84.7 0 77.6s5.8-12.9 12.9-12.9h12.9v12.9zm6.5 0c0-7.1 5.8-12.9 12.9-12.9s12.9 5.8 12.9 12.9v32.3c0 7.1-5.8 12.9-12.9 12.9s-12.9-5.8-12.9-12.9V77.6z" fill="#e01e5a" />
      <path d="M45.2 25.8c-7.1 0-12.9-5.8-12.9-12.9S38.1 0 45.2 0s12.9 5.8 12.9 12.9v12.9H45.2zm0 6.5c7.1 0 12.9 5.8 12.9 12.9s-5.8 12.9-12.9 12.9H12.9C5.8 58.1 0 52.3 0 45.2s5.8-12.9 12.9-12.9h32.3z" fill="#36c5f0" />
      <path d="M97 45.2c0-7.1 5.8-12.9 12.9-12.9s12.9 5.8 12.9 12.9-5.8 12.9-12.9 12.9H97V45.2zm-6.5 0c0 7.1-5.8 12.9-12.9 12.9s-12.9-5.8-12.9-12.9V12.9C64.7 5.8 70.5 0 77.6 0s12.9 5.8 12.9 12.9v32.3z" fill="#2eb67d" />
      <path d="M77.6 97c7.1 0 12.9 5.8 12.9 12.9s-5.8 12.9-12.9 12.9-12.9-5.8-12.9-12.9V97h12.9zm0-6.5c-7.1 0-12.9-5.8-12.9-12.9s5.8-12.9 12.9-12.9h32.3c7.1 0 12.9 5.8 12.9 12.9s-5.8 12.9-12.9 12.9H77.6z" fill="#ecb22e" />
    </svg>
  );
}
