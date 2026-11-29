"use client";

import { useEffect, useRef } from "react";
import type { LearningActivityType } from "@/lib/student/learning-time";
import {
  ActiveLearningSessionTracker,
  HEARTBEAT_INTERVAL_MS,
  INACTIVITY_TIMEOUT_MS,
  type TrackerHeartbeatPayload,
} from "@/lib/student/learning-tracker-core";

const LEADER_CHANNEL_NAME = "codexa-active-learning-leader";
const LEADER_STORAGE_KEY = "codexa:active-learning-leader";

interface UseActiveLearningTrackerOptions {
  enabled: boolean;
  courseId?: string;
  sectionId?: string;
  lessonId?: string;
  activityType: LearningActivityType;
  isActive: boolean;
  enableIdleTimeout?: boolean;
}

async function postHeartbeat(
  payload: TrackerHeartbeatPayload,
  useBeacon: boolean
): Promise<{ ok: boolean; sessionExpired?: boolean }> {
  const body = JSON.stringify(payload);

  if (
    useBeacon &&
    typeof navigator !== "undefined" &&
    typeof navigator.sendBeacon === "function"
  ) {
    const sent = navigator.sendBeacon(
      "/api/learning-time",
      new Blob([body], { type: "application/json" })
    );
    if (sent) return { ok: true };
  }

  try {
    const res = await fetch("/api/learning-time", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    });
    if (!res.ok) {
      return { ok: false };
    }
    const json = (await res.json()) as {
      ok?: boolean;
      sessionExpired?: boolean;
    };
    return {
      ok: Boolean(json.ok),
      sessionExpired: Boolean(json.sessionExpired),
    };
  } catch {
    return { ok: false };
  }
}

export function useActiveLearningTracker({
  enabled,
  courseId,
  sectionId,
  lessonId,
  activityType,
  isActive,
  enableIdleTimeout = false,
}: UseActiveLearningTrackerOptions) {
  const trackerRef = useRef<ActiveLearningSessionTracker | null>(null);
  const tabIdRef = useRef<string>("");

  // Initialize / reset tracker when the target lesson/activity changes
  useEffect(() => {
    if (!tabIdRef.current) {
      tabIdRef.current =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }

    if (!enabled || !courseId || !sectionId || !lessonId) {
      trackerRef.current = null;
      return;
    }

    const tracker = new ActiveLearningSessionTracker({
      courseId,
      sectionId,
      lessonId,
      activityType,
    });
    trackerRef.current = tracker;

    const sendPayload = async (
      payload: TrackerHeartbeatPayload | null,
      useBeacon = false
    ) => {
      if (!payload) return;
      const res = await postHeartbeat(payload, useBeacon);
      tracker.handleResponse(payload, res);
    };

    // Multi-tab coordination via BroadcastChannel + localStorage
    const tabId = tabIdRef.current;
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(LEADER_CHANNEL_NAME);
      channel.onmessage = (event: MessageEvent<{ type?: string; tabId?: string }>) => {
        if (event.data?.type === "claim" && event.data.tabId !== tabId) {
          const flushPayload = tracker.setState({ isLeader: false });
          void sendPayload(flushPayload);
        }
      };
    }

    const onStorage = (event: StorageEvent) => {
      if (event.key === LEADER_STORAGE_KEY && event.newValue && event.newValue !== tabId) {
        const flushPayload = tracker.setState({ isLeader: false });
        void sendPayload(flushPayload);
      }
    };
    window.addEventListener("storage", onStorage);

    const onVisibilityChange = () => {
      const visible = document.visibilityState === "visible";
      const payload = tracker.setState({ isTabVisible: visible });
      void sendPayload(payload);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const onPageHide = () => {
      const flushPayload = tracker.flush();
      if (flushPayload) {
        void sendPayload(flushPayload, true);
      }
    };
    window.addEventListener("pagehide", onPageHide);

    // Optional inactivity timeout for interactive/practice/quiz activities
    let idleTimer: ReturnType<typeof setTimeout> | null = null;
    const resetIdleTimer = () => {
      if (!enableIdleTimeout) return;
      if (idleTimer) clearTimeout(idleTimer);
      const wakePayload = tracker.setState({ isIdle: false });
      void sendPayload(wakePayload);
      idleTimer = setTimeout(() => {
        const idlePayload = tracker.setState({ isIdle: true });
        void sendPayload(idlePayload);
      }, INACTIVITY_TIMEOUT_MS);
    };

    const activityEvents = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    if (enableIdleTimeout) {
      for (const evt of activityEvents) {
        window.addEventListener(evt, resetIdleTimer, { passive: true });
      }
      resetIdleTimer();
    }

    // Periodic heartbeat (30s)
    const heartbeatTimer = setInterval(() => {
      const payload = tracker.tick();
      void sendPayload(payload);
    }, HEARTBEAT_INTERVAL_MS);

    return () => {
      clearInterval(heartbeatTimer);
      if (idleTimer) clearTimeout(idleTimer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("storage", onStorage);
      if (enableIdleTimeout) {
        for (const evt of activityEvents) {
          window.removeEventListener(evt, resetIdleTimer);
        }
      }
      channel?.close();

      const finalPayload = tracker.flush();
      if (finalPayload) {
        void sendPayload(finalPayload, true);
      }
    };
  }, [enabled, courseId, sectionId, lessonId, activityType, enableIdleTimeout]);

  // Sync activity state (e.g. YouTube PLAYING vs PAUSED)
  useEffect(() => {
    const tracker = trackerRef.current;
    if (!enabled || !tracker) return;

    const tabId = tabIdRef.current;
    const isVisible =
      typeof document === "undefined" ||
      document.visibilityState === "visible";

    if (isActive && isVisible) {
      try {
        localStorage.setItem(LEADER_STORAGE_KEY, tabId);
      } catch {
        // Ignore storage errors in restricted contexts
      }
      if (typeof BroadcastChannel !== "undefined") {
        const ch = new BroadcastChannel(LEADER_CHANNEL_NAME);
        ch.postMessage({ type: "claim", tabId });
        ch.close();
      }
    }

    const payload = tracker.setState({
      isActivityActive: isActive,
      isTabVisible: isVisible,
      isLeader: isActive ? true : tracker.isTrackingNow(),
    });

    if (payload) {
      void postHeartbeat(payload, false).then((res) => {
        tracker.handleResponse(payload, res);
      });
    }
  }, [enabled, isActive]);
}
