import { DAY_MS, HOUR_MS, MINUTE_MS } from 'src/app/_lib/constants';

export function getUtcTimeText(isoTime: string): string {
  const minuteText = new Date(isoTime)
    .toISOString()
    .slice(0, 'yyyy-mm-ddThh:mm'.length);

  return `${minuteText.replace('T', ' ')} UTC`;
}

export function getTimeAgoText(isoTime: string, nowMs: number): string {
  const elapsedMs = Math.max(0, nowMs - Date.parse(isoTime));
  if (elapsedMs < HOUR_MS) {
    return `${Math.floor(elapsedMs / MINUTE_MS)} min ago`;
  }
  if (elapsedMs < DAY_MS) {
    return `${Math.floor(elapsedMs / HOUR_MS)} h ago`;
  }

  return `${Math.floor(elapsedMs / DAY_MS)} d ago`;
}
