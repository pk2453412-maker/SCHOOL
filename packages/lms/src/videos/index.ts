export const MAX_VIDEO_STREAM_CHUNK_BYTES = 2 * 1024 * 1024; // 2 MiB max streamed chunk avoids buffering large videos in RAM

export interface ParsedByteRange {
  start: number;
  end: number;
  chunkLength: number;
  isPartial: boolean;
}

/**
 * Parses an HTTP Range header (e.g. `bytes=0-1048575` or `bytes=1024-`) for VPS private video streaming.
 * Clamps open-ended reads to MAX_VIDEO_STREAM_CHUNK_BYTES so full video files are never loaded into Node memory.
 */
export function parseHttpByteRange(
  rangeHeader: string | null | undefined,
  totalSizeBytes: number,
  maxChunkBytes = MAX_VIDEO_STREAM_CHUNK_BYTES,
): ParsedByteRange | { unsatisfiable: true } {
  if (!Number.isInteger(totalSizeBytes) || totalSizeBytes <= 0) {
    return { unsatisfiable: true };
  }
  if (!rangeHeader || !rangeHeader.trim()) {
    const end = Math.min(totalSizeBytes - 1, maxChunkBytes - 1);
    return {
      start: 0,
      end,
      chunkLength: end + 1,
      isPartial: end < totalSizeBytes - 1,
    };
  }
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) {
    return { unsatisfiable: true };
  }
  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) {
    return { unsatisfiable: true };
  }
  if (!rawStart && rawEnd) {
    const suffixLength = Number(rawEnd);
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) {
      return { unsatisfiable: true };
    }
    const start = Math.max(0, totalSizeBytes - Math.min(suffixLength, maxChunkBytes));
    const end = totalSizeBytes - 1;
    return { start, end, chunkLength: end - start + 1, isPartial: true };
  }
  const start = Number(rawStart);
  if (!Number.isInteger(start) || start < 0 || start >= totalSizeBytes) {
    return { unsatisfiable: true };
  }
  const requestedEnd = rawEnd ? Number(rawEnd) : start + maxChunkBytes - 1;
  if (!Number.isInteger(requestedEnd) || requestedEnd < start) {
    return { unsatisfiable: true };
  }
  const cappedEnd = Math.min(totalSizeBytes - 1, requestedEnd, start + maxChunkBytes - 1);
  return {
    start,
    end: cappedEnd,
    chunkLength: cappedEnd - start + 1,
    isPartial: true,
  };
}

const APPROVED_EMBED_HOSTS = new Set(["www.youtube-nocookie.com", "player.vimeo.com"]);

export function isApprovedEducationalVideoEmbed(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && APPROVED_EMBED_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}
