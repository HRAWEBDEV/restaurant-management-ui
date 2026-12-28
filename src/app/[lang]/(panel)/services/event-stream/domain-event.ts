import { z } from "zod";

/**
 * The delivery envelope the engine's `/v1/workspace/events` SSE stream
 * carries per message (mirrors the engine's `domainEventEnvelopeSchema`).
 * Payloads are notification-only — the entity id keyed per entity — so
 * consumers react by invalidating/refetching through the normal GET
 * endpoints, never by merging payload data into client state.
 *
 * `id` is the event's seq, the cursor a reconnecting stream passes back as
 * `since=` to replay what it missed. `occurredAt` is an ISO datetime string
 * over the wire (the engine stores a timestamptz; JSON serializes it).
 */
const domainEventEnvelopeSchema = z.object({
  id: z.number().int().min(0),
  type: z.string(),
  workspaceId: z.uuid(),
  occurredAt: z.string(),
  payload: z.record(z.string(), z.unknown()),
});

type DomainEventEnvelope = z.infer<typeof domainEventEnvelopeSchema>;

/**
 * Parses one SSE `data:` payload into the envelope. Returns `null` when the
 * payload does not validate — a malformed message is dropped (its seq is
 * still consumed as the cursor) instead of poisoning the whole stream.
 */
function parseDomainEventEnvelope(data: string): DomainEventEnvelope | null {
  let json: unknown;

  try {
    json = JSON.parse(data);
  } catch {
    return null;
  }

  const parsed = domainEventEnvelopeSchema.safeParse(json);

  return parsed.success ? parsed.data : null;
}

export type { DomainEventEnvelope };
export { domainEventEnvelopeSchema, parseDomainEventEnvelope };
