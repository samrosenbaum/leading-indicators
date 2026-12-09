/** True when the AI Gateway can be reached (API key locally, OIDC on Vercel). */
export const llmAvailable = () => Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN);
