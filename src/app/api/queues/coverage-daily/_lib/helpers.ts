import 'server-only';

import type { MessageMetadata } from '@vercel/queue';
import type { ScheduleQueueMessage } from '@vercel/schedules';

import { getDatabase, run } from 'src/services/database/mod';
import { getLegacyRangoClient } from 'src/services/rango/mod';

export async function recordCoverageRun(
  message: ScheduleQueueMessage,
  _metadata: MessageMetadata,
): Promise<void> {
  const executedAt = new Date();
  const database = getDatabase();
  await getLegacyRangoClient().getAllMetadata();

  await database.batch([
    database.insert(run).values({
      id: message.executionId,
      kind: 'coverage',
      scheduledAt: new Date(message.scheduledAt),
      executedAt,
    }),
  ]);
}
