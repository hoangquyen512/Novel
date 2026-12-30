export const LOCAL_WRITE_MS = 1500;

export function shouldRecordProgress(now: number, lastWriteAt: number, blockChanged: boolean): boolean {
  if (blockChanged) return true;
  return now - lastWriteAt >= LOCAL_WRITE_MS;
}
