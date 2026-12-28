export function getRunDate(scheduledAt: string): string {
  return new Date(scheduledAt).toISOString().slice(0, 'yyyy-mm-ddTHH'.length);
}
