/**
 * Runs every demo prompt through the real agent (demo brain) and checks that
 * each one reaches a final answer. Run: pnpm test:demo
 */
import assert from 'node:assert/strict';
import { createLeadingIndicatorsAgent } from '../lib/agent';

const cases: [string, string, RegExp][] = [
  ['status', 'How am I doing on my leading indicators this week?', /First meetings booked: \d+ this week/],
  ['accounts', 'Top 5 accounts I should reach out to this week', /Why now/],
  ['draft', 'Draft me an email and a LinkedIn DM for my #1 account', /Both drafts/],
  ['draft-named', 'Write an email to BrightPath', /Both drafts/],
  ['slack', 'Create a shared Slack channel with my top account', /approval/],
  ['working', "What's working for the top reps?", /3 things to steal/],
  ['releases', 'Any new releases in #edp-announcements?', /edp-announcements/],
  ['competitors', 'What competitor news can I use?', /Competitor watch/],
  ['plan', 'Help me hit my number this week', /The math/],
  ['plan-legacy', 'Help me get to 10 meetings this week', /The math/],
  ['plays', 'What plays are working across other teams?', /proven plays match/],
  ['run-play', 'Run the "Cloudflare pricing → side-by-side cost model" play on my matched accounts', /queued the rest of the play/],
  ['run-play-2', 'Run the "Security-led entry for regulated industries" play on my matched accounts', /Ran \*\*Security/],
  ['run-motion', 'Run the "Open Slack Connect on the first reply" play on my matched accounts', /runs on replies/],
  ['releases-still', 'Any new releases in #edp-announcements I can build PG plays around?', /edp-announcements/],
  ['greeting', 'hi', /first meetings\*\* this week/],
  ['help', 'what can you do?', /Leading Indicators coach/],
];

for (const [name, prompt, expected] of cases) {
  const agent = await createLeadingIndicatorsAgent();
  const result = await agent.generate({ prompt });
  const approvals = result.content.filter((c) => c.type === 'tool-approval-request');
  const output = approvals.length ? `approval requested for ${approvals.length} tool call(s)` : result.text;
  assert.match(output, expected, `${name}: unexpected output\n${output}`);
  const tools = result.steps.flatMap((s) => s.toolCalls.map((c) => c.toolName));
  console.log(`✓ ${name.padEnd(12)} tools: ${tools.join(', ') || '(none)'}`);
}
