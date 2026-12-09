'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithApprovalResponses } from 'ai';
import { useEffect, useState } from 'react';
import Markdown from 'react-markdown';
import { ToolPart } from '@/components/tool-parts';
import type { LeadingIndicatorsUIMessage } from '@/lib/agent';

const SUGGESTIONS = [
  'How am I doing on my leading indicators this week?',
  'Top 5 accounts I should reach out to this week, with the angle for each',
  'Draft an email and a LinkedIn DM for my #1 account',
  'Open a Slack Connect channel with my top account',
  "What's working for the top reps that I'm not doing?",
  'Any new releases in #edp-announcements I can build a play around?',
  'What competitor news can I use this week?',
];

export default function Page() {
  const [input, setInput] = useState('');
  const [status, setStatus] = useState<Record<string, boolean>>({});
  const { messages, sendMessage, addToolApprovalResponse, status: chatStatus, error } = useChat<LeadingIndicatorsUIMessage>({
    transport: new DefaultChatTransport({ api: '/api/chat' }),
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  });

  useEffect(() => {
    fetch('/api/status').then((r) => r.json()).then(setStatus).catch(() => {});
  }, []);

  const send = (text: string) => {
    if (!text.trim()) return;
    sendMessage({ text });
    setInput('');
  };

  return (
    <main>
      <header>
        <h1>▲ Leading Indicators Coach</h1>
        <div className="badges">
          {Object.entries(status).map(([k, v]) => (
            <span key={k} className={`badge ${v ? 'live' : ''}`} title={v ? 'live' : 'demo data'}>{k}</span>
          ))}
        </div>
      </header>

      {messages.length === 0 && (
        <>
          <p className="muted">Goal: 10 customer meetings a week. Ask where you stand, then let&apos;s close the gap.</p>
          <div className="suggestions">
            {SUGGESTIONS.map((s) => (
              <button key={s} className="secondary" onClick={() => send(s)}>{s}</button>
            ))}
          </div>
        </>
      )}

      {messages.map((m) => (
        <div key={m.id} className={`msg ${m.role}`}>
          <div className="bubble">
            {m.parts.map((part, i) =>
              part.type === 'text' ? (
                <Markdown key={i}>{part.text}</Markdown>
              ) : (
                <ToolPart key={i} part={part} onApproval={addToolApprovalResponse} />
              ),
            )}
          </div>
        </div>
      ))}
      {error && <div className="card muted">Error: {error.message}</div>}

      <form className="composer" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <div className="inner">
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask your coach…" disabled={chatStatus !== 'ready'} />
          <button type="submit" disabled={chatStatus !== 'ready'}>Send</button>
        </div>
      </form>
    </main>
  );
}
