import { ToolLoopAgent, isStepCount, type InferAgentUIMessage } from 'ai';
import { config } from '../config';
import { getIndexTools } from '../data/sources/index-mcp';
import { staticTools } from '../tools';
import { instructions } from './instructions';

const settings = {
  model: config.model,
  stopWhen: isStepCount(25),
  toolApproval: { createSharedSlackChannel: 'user-approval' as const },
};

/** Built per request so instructions carry today's date and Index MCP tools are discovered live. */
export async function createLeadingIndicatorsAgent() {
  const indexTools = await getIndexTools();
  return new ToolLoopAgent({
    ...settings,
    instructions: instructions(),
    tools: { ...indexTools, ...staticTools },
  });
}

// Static shape used for client-side typing of tool parts.
const typedAgent = new ToolLoopAgent({ ...settings, tools: staticTools });
export type LeadingIndicatorsUIMessage = InferAgentUIMessage<typeof typedAgent>;
