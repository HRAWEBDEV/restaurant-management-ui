import { describe, expect, test } from "vitest";

import {
  domainEventEnvelopeSchema,
  parseDomainEventEnvelope,
} from "../domain-event";

const validEnvelope = {
  id: 42,
  type: "catalog.category.created",
  workspaceId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  occurredAt: "2026-12-28T10:00:00.000Z",
  payload: { categoryId: "0b14d782-51e7-4a0e-9e0a-2a2f6b6f1f01" },
};

describe("domainEventEnvelopeSchema", () => {
  test("accepts the engine's wire envelope", () => {
    expect(domainEventEnvelopeSchema.parse(validEnvelope)).toEqual(
      validEnvelope,
    );
  });

  test("rejects a non-integer seq", () => {
    expect(
      domainEventEnvelopeSchema.safeParse({
        ...validEnvelope,
        id: "42",
      }).success,
    ).toBe(false);
  });

  test("rejects a payload that is not a record", () => {
    expect(
      domainEventEnvelopeSchema.safeParse({
        ...validEnvelope,
        payload: ["categoryId"],
      }).success,
    ).toBe(false);
  });
});

describe("parseDomainEventEnvelope", () => {
  test("parses a serialized envelope", () => {
    expect(parseDomainEventEnvelope(JSON.stringify(validEnvelope))).toEqual(
      validEnvelope,
    );
  });

  test("returns null for invalid JSON", () => {
    expect(parseDomainEventEnvelope("{not json")).toBeNull();
  });

  test("returns null when the envelope does not validate", () => {
    expect(
      parseDomainEventEnvelope(JSON.stringify({ ...validEnvelope, id: null })),
    ).toBeNull();
  });
});
