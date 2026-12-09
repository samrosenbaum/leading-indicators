import { config } from '../config';
import { mockAnnouncements } from '../data/mock';
import { readChannel } from '../slack';
import type { Announcement, DataSource } from '../data/types';

export async function getRecentReleases(days = 14): Promise<{ announcements: Announcement[]; source: DataSource }> {
  try {
    const live = await readChannel(config.slack.edpChannel, days);
    if (live) return { announcements: live, source: 'slack' };
  } catch (e) {
    console.warn('[releases] slack read failed', e);
  }
  return { announcements: mockAnnouncements, source: 'slack' };
}
