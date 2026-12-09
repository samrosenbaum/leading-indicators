/**
 * Verifies the agent wiring (tools, loop, approval gate) with a scripted mock
 * model, so it runs in CI without an AI Gateway key. Run: pnpm test:agent
 */
import assert from 'node:assert/strict';
import { ToolLoopAgent, isStepCount } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { staticTools } from '../lib/tools';

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
};
const call = (id: string, toolName: string, input: unknown) => ({ type: 'tool-call' as const, toolCallId: id, toolName, input: JSON.stringify(input) });

const script = [
  [call('1', 'getLeadingIndicators', {}), call('2', 'getTopAccounts', { limit: 5 })],
  [
    call('3', 'presentDraft', { accountName: 'Quanta Commerce', channel: 'email', to: { name: 'Priya Shah', email: 'priya@quanta.example' }, subject: 'cloudflare pricing', body: 'Hi Priya, ...', angle: 'Cloudflare price change + pricing page visits' }),
    call('4', 'createSharedSlackChannel', { accountName: 'Quanta Commerce', emails: ['priya@quanta.example'], kickoffMessage: 'Hey {{prospect}}!' }),
  ],
];
let step = 0;
const model = new MockLanguageModelV4({
  doGenerate: async () => {
    const content = script[step++];
    return content
      ? { content, finishReason: { unified: 'tool-calls', raw: undefined }, usage, warnings: [] }
      : { content: [{ type: 'text', text: 'done' }], finishReason: { unified: 'stop', raw: undefined }, usage, warnings: [] };
  },
});

const agent = new ToolLoopAgent({
  model,
  tools: staticTools,
  stopWhen: isStepCount(10),
  toolApproval: { createSharedSlackChannel: 'user-approval' },
});

const result = await agent.generate({ prompt: 'How am I doing, and help me get meetings' });
const results = result.steps.flatMap((s) => s.toolResults);
const names = results.map((r) => r.toolName);

assert.ok(names.includes('getLeadingIndicators'), 'leading indicators ran');
assert.ok(names.includes('getTopAccounts'), 'top accounts ran');
assert.ok(names.includes('presentDraft'), 'draft presented');
assert.ok(!names.includes('createSharedSlackChannel'), 'slack channel must wait for approval');

const li = results.find((r) => r.toolName === 'getLeadingIndicators')!.output as { indicators: { key: string; plan: number }[] };
assert.equal(li.indicators.find((i) => i.key === 'firstMeetingsBooked')?.plan, 10.8);
const draft = results.find((r) => r.toolName === 'presentDraft')!.output as { mailto?: string };
assert.match(draft.mailto ?? '', /^mailto:priya%40quanta\.example/);

const approvals = result.content.filter((c) => c.type === 'tool-approval-request');
assert.equal(approvals.length, 1, 'one approval request for the Slack channel');

console.log('✓ agent loop: tools executed', names, '| approval pending for createSharedSlackChannel');
