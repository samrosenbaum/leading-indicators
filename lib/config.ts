const env = (key: string) => {
  const value = process.env[key];
  return value && value.trim() !== '' ? value : undefined;
};

export const config = {
  /** 'demo' (default): scripted agent + seeded data, no keys needed. 'live': real LLM via AI Gateway. */
  mode: (env('AGENT_MODE') === 'live' ? 'live' : 'demo') as 'demo' | 'live',
  model: env('AGENT_MODEL') ?? 'anthropic/claude-sonnet-5.5',
  rep: {
    email: env('REP_EMAIL') ?? 'rep@vercel.com',
    name: env('REP_NAME') ?? 'Sam Rosenbaum',
    title: env('REP_TITLE') ?? 'Startups Greenfield Account Executive',
    slackUserId: env('SLACK_REP_USER_ID'),
  },
  /**
   * Per-rep plan. Holding the weekly plan pace for 13 weeks books ~$600K,
   * 109% of the $550K committed quota; the minimums are the floor for commit.
   */
  plan: {
    quota: 550_000,
    planBookings: 600_000,
    weeksPerQuarter: 13,
    pipelineCoverage: 3,
    weekly: {
      firstMeetingsBooked: { plan: 10.8, min: 9.9, quarter: 140 },
      firstMeetingsHeld: { plan: 9.2, min: 8.4, quarter: 119 },
      sqos: { plan: 3.7, min: 3.4, quarter: 48 },
      pipeline: { plan: 137_000, min: 126_000, quarter: 1_800_000 },
      sqoToStage2: { plan: 0.5 },
      totalMeetings: { plan: 23 },
    },
  },
  internalDomains: ['vercel.com'],
  index: { url: env('INDEX_MCP_URL'), token: env('INDEX_MCP_TOKEN') },
  salesforce: {
    instanceUrl: env('SALESFORCE_INSTANCE_URL'),
    accessToken: env('SALESFORCE_ACCESS_TOKEN'),
  },
  google: { calendarAccessToken: env('GOOGLE_CALENDAR_ACCESS_TOKEN') },
  warehouse: { signalsUrl: env('WAREHOUSE_SIGNALS_URL'), token: env('WAREHOUSE_TOKEN') },
  outreach: { accessToken: env('OUTREACH_ACCESS_TOKEN') },
  slack: {
    botToken: env('SLACK_BOT_TOKEN'),
    userToken: env('SLACK_USER_TOKEN'),
    signingSecret: env('SLACK_SIGNING_SECRET'),
    edpChannel: env('SLACK_EDP_CHANNEL') ?? 'edp-announcements',
  },
  kv: { url: env('KV_REST_API_URL'), token: env('KV_REST_API_TOKEN') },
  cronSecret: env('CRON_SECRET'),
};

/** Which integrations are live vs. falling back to seeded mock data. */
export function integrationStatus() {
  return {
    index: Boolean(config.index.url),
    salesforce: Boolean(config.salesforce.instanceUrl && config.salesforce.accessToken),
    googleCalendar: Boolean(config.google.calendarAccessToken),
    warehouse: Boolean(config.warehouse.signalsUrl),
    outreach: Boolean(config.outreach.accessToken),
    slack: Boolean(config.slack.botToken),
    slackPostAsRep: Boolean(config.slack.userToken),
    kv: Boolean(config.kv.url && config.kv.token),
  };
}
