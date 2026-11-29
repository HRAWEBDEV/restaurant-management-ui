import { describe, expect, test, vi, afterEach } from "vitest";
import { act } from "@testing-library/react";

import {
  publishAuthMessage,
  subscribeAuthBroadcast,
  type AuthBroadcastMessage,
} from "../auth-broadcast";

const CHANNEL_NAME = "app-auth";

const externalChannels: BroadcastChannel[] = [];

afterEach(() => {
  externalChannels.splice(0).forEach((channel) => channel.close());
});

function listen(): AuthBroadcastMessage[] {
  const messages: AuthBroadcastMessage[] = [];
  const channel = new BroadcastChannel(CHANNEL_NAME);

  channel.onmessage = (event) => messages.push(event.data);
  externalChannels.push(channel);

  return messages;
}

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe("auth-broadcast", () => {
  test("publish posts the message to other channel instances", async () => {
    const messages = listen();

    publishAuthMessage({ type: "logout" });
    await flush();

    expect(messages).toEqual([{ type: "logout" }]);
  });

  test("subscribe receives messages from other channel instances", async () => {
    const handler = vi.fn();
    const unsubscribe = subscribeAuthBroadcast(handler);

    try {
      const externalChannel = new BroadcastChannel(CHANNEL_NAME);

      await act(async () => {
        externalChannel.postMessage({ type: "login" });
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      externalChannel.close();

      expect(handler).toHaveBeenCalledTimes(1);
      expect(handler).toHaveBeenCalledWith({ type: "login" });
    } finally {
      unsubscribe();
    }
  });

  test("subscribe filters out messages with an unknown type", async () => {
    const handler = vi.fn();
    const unsubscribe = subscribeAuthBroadcast(handler);

    try {
      const externalChannel = new BroadcastChannel(CHANNEL_NAME);

      await act(async () => {
        externalChannel.postMessage({ type: "something-else" });
        externalChannel.postMessage({ type: "logout" });
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      externalChannel.close();

      expect(handler).toHaveBeenCalledTimes(1);
      expect(handler).toHaveBeenCalledWith({ type: "logout" });
    } finally {
      unsubscribe();
    }
  });

  test("unsubscribing removes the handler", async () => {
    const handler = vi.fn();
    const unsubscribe = subscribeAuthBroadcast(handler);

    unsubscribe();

    const externalChannel = new BroadcastChannel(CHANNEL_NAME);

    await act(async () => {
      externalChannel.postMessage({ type: "logout" });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    externalChannel.close();

    expect(handler).not.toHaveBeenCalled();
  });

  test("no-ops when BroadcastChannel is unsupported", async () => {
    const original = window.BroadcastChannel;

    Reflect.deleteProperty(window, "BroadcastChannel");
    vi.resetModules();

    try {
      const { publishAuthMessage, subscribeAuthBroadcast } = await import(
        "../auth-broadcast"
      );

      expect(() => publishAuthMessage({ type: "logout" })).not.toThrow();

      const handler = vi.fn();
      const unsubscribe = subscribeAuthBroadcast(handler);

      expect(unsubscribe).toBeTypeOf("function");

      unsubscribe();
      expect(handler).not.toHaveBeenCalled();
    } finally {
      if (original) {
        window.BroadcastChannel = original;
      }
    }
  });
});
