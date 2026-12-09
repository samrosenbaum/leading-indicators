'use client';

import { useState } from 'react';
import type { LeadingIndicatorsUIMessage } from '@/lib/agent';

type Part = LeadingIndicatorsUIMessage['parts'][number];
type ApprovalFn = (r: { id: string; approved: boolean }) => void;

const pendingLabel: Record<string, string> = {
  'tool-getLeadingIndicators': 'Pulling your Leading Indicators…',
  'tool-getTopAccounts': 'Ranking accounts by signal…',
  'tool-getAccountDetail': 'Reading account signals…',
  'tool-presentDraft': 'Drafting…',
  'tool-createSharedSlackChannel': 'Setting up Slack Connect…',
  'tool-getWhatsWorking': 'Scanning sequences and top reps…',
  'tool-getRecentReleases': 'Reading #edp-announcements…',
  'tool-getCompetitorNews': 'Scanning competitor news…',
  'tool-getIntegrationStatus': 'Checking data sources…',
};

function Copy({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="secondary"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? 'Copied' : label}
    </button>
  );
}

export function ToolPart({ part, onApproval }: { part: Part; onApproval: ApprovalFn }) {
  if (!part.type.startsWith('tool-')) return null;
  const p = part as Extract<Part, { type: `tool-${string}` }>;

  if (p.state === 'output-error') return <div className="card muted">Tool error: {p.errorText}</div>;
  if (p.state === 'output-denied') return <div className="tool-pending">Skipped.</div>;

  switch (p.type) {
    case 'tool-getLeadingIndicators': {
      if (p.state !== 'output-available') break;
      const s = p.output;
      const pct = (n: number) => `${Math.min(100, (n / s.goal) * 100)}%`;
      return (
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h3>Meetings this week</h3>
            <span className={`pace ${s.pace}`}>{s.pace.replace('-', ' ')}</span>
          </div>
          <div className="row">
            <span className="big">{s.projected}</span>
            <span className="muted">/ {s.goal} goal · {s.held} held · {s.scheduled} scheduled · gap {s.gap}</span>
          </div>
          <div className="meter">
            <div className="held" style={{ width: pct(s.held) }} />
            <div className="scheduled" style={{ width: pct(s.scheduled) }} />
          </div>
          <div className="muted">source: {s.source}</div>
        </div>
      );
    }
    case 'tool-getTopAccounts': {
      if (p.state !== 'output-available') break;
      return (
        <div className="card">
          <h3>Top accounts to reach this week</h3>
          <table>
            <thead><tr><th>#</th><th>Account</th><th>Score</th><th>Why now</th></tr></thead>
            <tbody>
              {p.output.accounts.map((a, i) => (
                <tr key={a.id}>
                  <td>{i + 1}</td>
                  <td>{a.name}<div className="muted">{a.currentStack.join(', ')}</div></td>
                  <td>{a.score}</td>
                  <td>{a.topSignal}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="muted">source: {p.output.source}</div>
        </div>
      );
    }
    case 'tool-presentDraft': {
      if (p.state !== 'output-available') break;
      const d = p.output;
      const full = d.subject ? `Subject: ${d.subject}\n\n${d.body}` : d.body;
      return (
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h3>{d.channel === 'email' ? '✉️ Email' : d.channel === 'linkedin' ? '💼 LinkedIn DM' : '💬 Slack'} · {d.to.name}{d.to.title ? `, ${d.to.title}` : ''} @ {d.accountName}</h3>
          </div>
          <div className="muted">Angle: {d.angle}</div>
          {d.subject && <div style={{ marginTop: 8 }}><strong>Subject:</strong> {d.subject}</div>}
          <pre className="draft">{d.body}</pre>
          <div className="row">
            <Copy text={full} />
            {d.mailto && <a className="button" href={d.mailto}><button>Open in mail</button></a>}
          </div>
        </div>
      );
    }
    case 'tool-createSharedSlackChannel': {
      if (p.state === 'approval-requested') {
        return (
          <div className="card">
            <h3>Create Slack Connect channel with {p.input.accountName}?</h3>
            <div className="muted">Invites: {p.input.emails.join(', ')}</div>
            <div className="muted" style={{ marginTop: 6 }}>Auto-posted as you when they join:</div>
            <pre className="draft">{p.input.kickoffMessage}</pre>
            <div className="row">
              <button onClick={() => onApproval({ id: p.approval.id, approved: true })}>Create &amp; invite</button>
              <button className="secondary" onClick={() => onApproval({ id: p.approval.id, approved: false })}>Cancel</button>
            </div>
          </div>
        );
      }
      if (p.state === 'output-available') return <SlackChannelResult output={p.output} />;
      break;
    }
    default:
      if (p.state === 'output-available') return null; // model summarizes these in text
  }
  return <div className="tool-pending">{pendingLabel[p.type] ?? 'Working…'}</div>;
}

function SlackChannelResult({ output }: { output: { channelId: string; channelName: string; invited: string[]; mock: boolean } }) {
  const [sim, setSim] = useState<string>();
  return (
    <div className="card">
      <h3>#{output.channelName} created {output.mock && <span className="badge">simulated</span>}</h3>
      <div className="muted">Invited {output.invited.join(', ')}. The kickoff posts as you when they join.</div>
      {output.mock && (
        <div className="row" style={{ marginTop: 8 }}>
          <button
            className="secondary"
            disabled={Boolean(sim)}
            onClick={async () => {
              const res = await fetch('/api/slack/simulate-join', { method: 'POST', body: JSON.stringify({ channelId: output.channelId }) });
              const json = await res.json();
              setSim(json.text ?? json.reason ?? json.error);
            }}
          >
            Simulate prospect joining
          </button>
        </div>
      )}
      {sim && <pre className="draft">{sim}</pre>}
    </div>
  );
}
