import { z } from "zod";

export const previewBridgeMessageSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("WB_PREVIEW_READY"),
      handshakeNonce: z.string().min(8).max(128),
      websiteId: z.uuid(),
      pageId: z.uuid(),
    })
    .strict(),
  z
    .object({
      type: z.literal("WB_PREVIEW_SELECT_SECTION"),
      handshakeNonce: z.string().min(8).max(128),
      sectionId: z.uuid(),
    })
    .strict(),
  z
    .object({
      type: z.literal("WB_PREVIEW_NAVIGATE_PAGE"),
      handshakeNonce: z.string().min(8).max(128),
      slug: z.string().max(160),
    })
    .strict(),
]);

export type PreviewBridgeMessage = z.infer<typeof previewBridgeMessageSchema>;

/**
 * Validates incoming postMessage events from an isolated preview iframe.
 * Rejects wildcard origins, mismatched sources, mismatched handshake nonces,
 * and unknown message payloads.
 */
export function parseVerifiedPreviewBridgeMessage(options: {
  event: Pick<MessageEvent, "origin" | "data" | "source">;
  expectedOrigin: string;
  expectedNonce: string;
  expectedSource?: Window | null;
}): PreviewBridgeMessage | null {
  if (!options.expectedOrigin || options.expectedOrigin === "*") {
    return null;
  }
  if (options.event.origin !== options.expectedOrigin) {
    return null;
  }
  if (options.expectedSource && options.event.source !== options.expectedSource) {
    return null;
  }
  const parsed = previewBridgeMessageSchema.safeParse(options.event.data);
  if (!parsed.success) {
    return null;
  }
  if (parsed.data.handshakeNonce !== options.expectedNonce) {
    return null;
  }
  return parsed.data;
}
