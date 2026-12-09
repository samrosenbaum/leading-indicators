/**
 * Multi-turn conversations: "yes" follow-ups, pronouns, account questions,
 * peers, negatives and off-script questions. Run: pnpm test:conversation
 */
import assert from 'node:assert/strict';
import type { ModelMessage } from 'ai';
import { createLeadingIndicatorsAgent } from '../lib/agent';

async function conversation(name: string, turns: [string, RegExp][]) {
  const messages: ModelMessage[] = [];
  for (const [user, expected] of turns) {
    messages.push({ role: 'user', content: user });
    const agent = await createLeadingIndicatorsAgent();
    const r = await agent.generate({ messages });
    messages.push(...r.response.messages);
    const approvals = r.content.filter((c) => c.type === 'tool-approval-request') as unknown as { toolCall: { input: unknown } }[];
    const drafts = r.steps.flatMap((s) => s.toolResults).filter((t) => t.toolName === 'presentDraft').map((t) => JSON.stringify(t.output));
    const out = [r.text, ...drafts, ...approvals.map((a) => `APPROVAL ${JSON.stringify(a.toolCall.input)}`)].join('\n');
    assert.match(out, expected, `[${name}] "${user}" → unexpected:\n${out.slice(0, 600)}`);
    console.log(`  ✓ ${user.padEnd(48)} → ${(r.text.split('\n')[0] || out.split('\n').find(Boolean) || '').slice(0, 70)}`);
  }
}

console.log('Yes-chain from status');
await conversation('yes-chain', [
  ['How am I doing this week?', /First meetings booked: \d+ this week/],
  ['yes', /best bets this week/],
  ['yes', /Quanta Commerce/],
  ['sure', /APPROVAL .*quantacommerce/],
]);
console.log('Account follow-ups + pronouns');
await conversation('account', [
  ['what about Ridgeline?', /Ridgeline Insurance\*\* is \*\*#\d/],
  ['yes', /Helen/],
  ['open a slack channel with them', /APPROVAL .*ridgelineins/],
]);
await conversation('pronoun-draft', [
  ['tell me about BrightPath', /BrightPath Learning\*\* is/],
  ['draft an email to them', /Marcus/],
  ['thanks', /Anytime/],
]);
console.log('Peers, plays, negatives, off-script');
await conversation('peer', [
  ['how many meetings did Jordan book last week?', /Jordan Park\*\* is booking/],
  ['yes', /Ran \*\*Usage spike/],
  ['yes', /APPROVAL .*nimbus/],
]);
await conversation('plays-yes', [
  ['what plays are working across other teams?', /proven plays/],
  ['yes', /Ran \*\*/],
]);
await conversation('working-yes', [
  ["what's working for the top reps?", /3 things to steal/],
  ['do it', /Ran \*\*Usage spike/],
]);
await conversation('releases-yes', [
  ['any new releases in #edp-announcements?', /edp-announcements/],
  ['yes please', /Nimbus/],
]);
await conversation('competitors-yes', [
  ['what competitor news can I use?', /Competitor watch/],
  ['ok', /Priya/],
]);
await conversation('plan-yes', [
  ['help me hit my number this week', /The math/],
  ['yes', /Quanta Commerce/],
]);
await conversation('negatives', [
  ['who should I reach out to?', /best bets/],
  ['no', /No problem/],
  ['yes', /Happy to/],
]);
await conversation('second', [
  ['top 5 accounts', /best bets/],
  ['draft one for the second one', /Marcus/],
]);
await conversation('off-script', [
  ['what is the weather in tokyo', /don't have data on that/],
  ['hi', /first meetings\*\* this week/],
]);
console.log('\nAll conversations passed.');
