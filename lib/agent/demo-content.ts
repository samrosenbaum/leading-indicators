/**
 * Hand-written playbook content for the demo accounts, used by the scripted
 * demo agent. In live mode the LLM writes this from the same tool results.
 */
export interface AccountPlay {
  whyNow: string;
  angle: string;
  persona: string; // who to hit first
  contactIndex: number;
  email: { subject: string; body: string };
  linkedin: string;
  kickoff: string;
  secondThread?: string;
  /** One-line action for the weekly plan. */
  action: string;
}

export const ACCOUNT_PLAYS: Record<string, AccountPlay> = {
  acc_quanta: {
    action: 'Email + LinkedIn to Priya Shah on the Cloudflare pricing change (drafts are one click away).',
    whyNow: 'They were on our pricing and enterprise pages 14 times this week, the same week Cloudflare changed Workers & Pages pricing.',
    angle: 'Cost certainty + storefront performance. Offer a side-by-side cost model on their real traffic before the new Cloudflare pricing hits their bill.',
    persona: 'Priya Shah (VP Eng) owns the infra budget; Dan Ortiz (Head of Frontend) feels the DX pain.',
    contactIndex: 0,
    email: {
      subject: 'your cloudflare bill next month',
      body: `Hi Priya,

With Cloudflare's Workers & Pages pricing changes landing, a few storefront teams on Pages have asked us to model what the same traffic costs on Vercel. Some were surprised.

Happy to run that comparison on Quanta's actual traffic, plus a Lighthouse diff on your top PDPs. It takes about 15 minutes to walk through.

Worth a look next Tuesday or Wednesday?

{{sender}}`,
    },
    linkedin: `Hi Priya, saw Quanta is hiring 3 senior Next.js engineers. Congrats on the growth. With the Cloudflare Pages pricing changes, I'm putting together cost comparisons for a few storefront teams. Want me to run one for Quanta? No call needed unless the numbers are interesting.`,
    kickoff: `Hey {{prospect}} 👋 thanks for jumping in! I'll drop the Cloudflare vs. Vercel cost model for Quanta's traffic here by Friday. Quick q so I get it right: roughly how many monthly requests does the storefront do today?`,
    secondThread: 'Loop in Dan Ortiz with a DX angle: preview deployments for every PR and the 3 new hires onboarding faster.',
  },
  acc_brightpath: {
    action: 'Congratulate Marcus Lee on the Series B, leading with the AI Gateway angle.',
    whyNow: 'Fresh $28M Series B, and their Vercel team went from 4 to 17 seats in 30 days. They are scaling fast on infra that was not built for it.',
    angle: 'Scale the AI tutor without hiring an infra team. AI Gateway for failover and spend controls on their OpenAI calls, plus Fluid compute for inference cost.',
    persona: 'Marcus Lee (Co-founder & CTO) is the decision maker; Hana Ito (Staff Eng, AI) is the champion.',
    contactIndex: 0,
    email: {
      subject: 'congrats on the series b',
      body: `Hi Marcus,

Congrats on the Series B. Your Vercel team also quadrupled in a month, so it looks like the hiring has already started.

One thing we see with AI products at this stage: the tutor calls OpenAI directly, so one provider outage takes the product down, and spend is hard to cap per feature. AI Gateway fixes both with a one-line change, and Fluid compute cuts the cost of waiting on model responses.

Open to 15 minutes to see if it fits your roadmap?

{{sender}}`,
    },
    linkedin: `Marcus, congrats on the Series B! 🎉 Quick one: is the AI tutor still calling OpenAI directly? We're helping a few edtech teams add failover + per-feature budgets with a one-line change. Happy to share what they did.`,
    kickoff: `Hey {{prospect}}, welcome! Excited to help BrightPath scale the tutor. To start: what's the bigger worry for you right now, provider outages or LLM spend? I'll share the matching setup from a similar edtech team.`,
    secondThread: 'Bring in Hana Ito with a hands-on AI SDK + AI Gateway working session.',
  },
  acc_nimbus: {
    action: '"31 timeouts last week" email to Sara Kim. Usage spikes are your highest-converting signal (21% reply rate).',
    whyNow: 'Pro usage is up 240% month over month and they hit function duration limits 31 times last week. They are outgrowing Pro right now.',
    angle: 'Enterprise upgrade: remove the limits they are hitting, move long-running functions to Fluid compute, and add SSO (they have been reading the SSO docs).',
    persona: 'Sara Kim (EM, Platform) sees the errors; Owen Hart (CTO) signs.',
    contactIndex: 0,
    email: {
      subject: '31 timeouts last week',
      body: `Hi Sara,

Heads up: Nimbus hit function duration limits 31 times last week, and usage is up about 240% month over month. Great growth, but those timeouts are probably reaching users.

Two quick fixes: move the long-running routes to Fluid compute, and get on a plan without those caps. I can show you exactly which functions are affected in 15 minutes.

Does Thursday work?

{{sender}}`,
    },
    linkedin: `Hi Sara, I'm your Vercel AE. Noticed some function timeouts on the Nimbus team as usage has grown. I have a quick fix list for which routes to move to Fluid compute. Want me to send it over?`,
    kickoff: `Hi {{prospect}} 👋 thanks for joining! I pulled the list of functions that timed out last week. Posting it here now. Want to walk through it together Thursday?`,
    secondThread: "Bring Owen Hart in on the Enterprise conversation once Sara confirms the pain. SSO is the security team's hook.",
  },
  acc_meridian: {
    action: 'Offer Grace Okafor an architecture session before their Next.js Platform Lead starts.',
    whyNow: 'They posted their first-ever Next.js Platform Lead role and are researching WAF and bot protection, so a new web platform is being scoped right now.',
    angle: 'Be part of the platform decision before the hire lands: compliant, secure Next.js hosting with Vercel Firewall, BotID and AI Gateway zero-data-retention routing.',
    persona: 'Grace Okafor (VP Digital Channels) owns the initiative; Raj Menon (Dir. Web Eng) will run the evaluation.',
    contactIndex: 0,
    email: {
      subject: 'your next.js platform lead role',
      body: `Hi Grace,

I saw Meridian is hiring its first Next.js Platform Lead. That usually means a new web platform is being scoped.

Banks we work with usually care about three things first: WAF and bot protection out of the box, SSO and audit logs, and keeping customer data out of any AI provider's retention. We cover all three natively.

Would a 20-minute architecture session with Raj's team before the hire starts be useful?

{{sender}}`,
    },
    linkedin: `Hi Grace, saw the Next.js Platform Lead posting. Exciting move for Meridian's digital channels. We've helped a few banks stand up secure Next.js platforms (WAF, bot protection, SSO). Happy to share the reference architecture if helpful.`,
    kickoff: `Welcome {{prospect}}! Glad to have a direct line. I'll share the reference architecture we use with banks (Firewall, BotID, SSO, audit logs). Which matters most for the first release?`,
    secondThread: 'Send Raj Menon the security reference architecture as a technical second thread.',
  },
  acc_tidal: {
    action: "Renewal-timed migration play to Ivan Petrov, with this quarter's migration credits.",
    whyNow: 'Their Netlify contract renews in about 95 days, they are still on Gatsby (in maintenance mode), and Netlify is retiring its legacy build image.',
    angle: 'Time the displacement to the renewal: a 2-week Gatsby → Next.js migration that keeps Contentful, backed by this quarter\'s migration credits.',
    persona: 'Ivan Petrov (CTO) owns the renewal; Ana Ruiz (Head of Product, Web) owns the roadmap pain.',
    contactIndex: 0,
    email: {
      subject: 'before your netlify renewal',
      body: `Hi Ivan,

With your Netlify renewal coming up in the next quarter, and Netlify retiring the legacy build image Gatsby sites depend on, you will touch the build either way.

We have a 2-week Gatsby → Next.js migration playbook that keeps Contentful as is. This quarter it comes with migration credits, so the move costs very little.

Worth 15 minutes to map it against your renewal date?

{{sender}}`,
    },
    linkedin: `Ivan, with Netlify retiring the legacy build image, a lot of Gatsby teams are re-evaluating. We've moved several media sites to Next.js in ~2 weeks while keeping Contentful. Happy to share the playbook.`,
    kickoff: `Hey {{prospect}} 👋 great to connect! Here's the Gatsby → Next.js migration plan we've run for other publishers. What's your renewal date, so we can work backward from it?`,
    secondThread: 'Ana Ruiz: page speed + editorial preview story.',
  },
  acc_ridgeline: {
    action: 'Send Helen Brooks a 90-day composable quick-win idea.',
    whyNow: 'A new SVP Digital joined 30 days ago, and the account is researching headless CMS and composable architecture.',
    angle: "Give the new exec a 90-day quick win: a composable front end on Next.js in front of AEM, without a rip-and-replace.",
    persona: 'Helen Brooks (SVP Digital) wants an early win; Tom Nguyen (Dir. Web Platform) has to deliver it.',
    contactIndex: 0,
    email: {
      subject: 'a 90-day win at ridgeline',
      body: `Hi Helen,

Congrats on the new role. New digital leaders often want a visible win in their first 90 days without a multi-year re-platform.

The pattern we see work: put a Next.js front end in front of your existing AEM content, ship one high-traffic journey (quotes, for example), and measure the conversion lift.

Open to a short call to see if it fits your plan?

{{sender}}`,
    },
    linkedin: `Helen, congrats on joining Ridgeline! If a composable front end is on your 90-day list, I'd be happy to share how other insurers shipped a first journey on Next.js in front of AEM.`,
    kickoff: `Welcome {{prospect}}! Thanks for joining. I'll share the "first 90 days" composable plan here. Which customer journey would you most want to improve first?`,
  },
};

export const RELEASE_PLAYS: Record<string, { accounts: string[]; play: string; opener: string }> = {
  a1: { accounts: ['Nimbus Analytics', 'BrightPath Learning'], play: 'Fluid compute cost play: cheaper I/O-heavy and AI workloads', opener: 'Fluid compute just became the default, and your long-running functions are exactly the workload it was built for.' },
  a2: { accounts: ['Meridian Bank', 'BrightPath Learning'], play: 'AI Gateway for regulated / fast-scaling AI teams', opener: 'You can now route AI calls with zero data retention and per-team budgets, which is usually the blocker for banks shipping AI features.' },
  a3: { accounts: ['Meridian Bank', 'Quanta Commerce'], play: 'Bot protection: BotID + managed rules', opener: 'BotID is now on every plan, which helps with bot checkout traffic and credential stuffing.' },
  a4: { accounts: ['Tidal Media Group'], play: 'Netlify/Gatsby migration credits, timed to their renewal', opener: 'This quarter we can fund most of a Gatsby → Next.js migration. Want to see the math against your renewal?' },
};

/** The play each demo account's hand-written email belongs to. */
export const PRIMARY_PLAY: Record<string, string> = {
  acc_quanta: 'cloudflare-cost-model',
  acc_nimbus: 'usage-spike-24h',
  acc_brightpath: 'series-b-blitz',
  acc_meridian: 'security-led-fsi',
  acc_tidal: 'renewal-timed-displacement',
  acc_ridgeline: 'new-exec-90-day',
};

/** Values used to fill play templates for each account. */
export const TEMPLATE_VARS: Record<string, Record<string, string>> = {
  acc_quanta: { metric: '14 pricing-page visits', competitor: 'Cloudflare' },
  acc_nimbus: { metric: '31 function timeouts' },
  acc_brightpath: { round: 'Series B', provider: 'OpenAI', feature: 'your AI tutor', metric: '4 → 17 team seats' },
  acc_meridian: { metric: 'bot-protection research' },
  acc_tidal: { competitor: 'Netlify' },
  acc_ridgeline: { metric: 'composable research' },
  acc_cobalt: { metric: 'App Router research' },
  acc_forge: { metric: 'recent visits' },
};
