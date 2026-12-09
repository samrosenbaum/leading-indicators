import { config } from '../../config';
import type { SequenceStat } from '../types';

export const outreachEnabled = () => Boolean(config.outreach.accessToken);

type OSequence = {
  id: string;
  attributes: {
    name: string;
    sequenceStepCount?: number;
    deliverCount?: number;
    replyCount?: number;
    openCount?: number;
    bounceCount?: number;
  };
  relationships?: { owner?: { data?: { id: string } } };
};

/** Sequences sorted by reply rate (Outreach API v2). */
export async function outreachSequences(): Promise<SequenceStat[]> {
  const res = await fetch('https://api.outreach.io/api/v2/sequences?page[size]=100&filter[enabled]=true', {
    headers: { Authorization: `Bearer ${config.outreach.accessToken}`, 'Content-Type': 'application/vnd.api+json' },
  });
  if (!res.ok) throw new Error(`Outreach failed: ${res.status}`);
  const { data } = (await res.json()) as { data: OSequence[] };
  return data
    .filter((s) => (s.attributes.deliverCount ?? 0) >= 25)
    .map((s) => {
      const delivered = s.attributes.deliverCount ?? 0;
      return {
        id: s.id,
        name: s.attributes.name,
        owner: s.relationships?.owner?.data?.id ?? 'unknown',
        persona: 'unknown',
        stepsCount: s.attributes.sequenceStepCount ?? 0,
        prospectsContacted: delivered,
        replyRate: delivered ? (s.attributes.replyCount ?? 0) / delivered : 0,
        meetingRate: 0, // Outreach doesn't expose this directly; join with SFDC meetings in Phase 2
        sampleOpener: '',
      };
    })
    .sort((a, b) => b.replyRate - a.replyRate);
}
