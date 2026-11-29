import type { LearningActivityType } from "./learning-time";

export const HEARTBEAT_INTERVAL_MS = 30_000;
export const INACTIVITY_TIMEOUT_MS = 120_000;
export const MAX_DELTA_SECONDS = 60;

export interface TrackerContext {
  courseId: string;
  sectionId: string;
  lessonId: string;
  activityType: LearningActivityType;
}

export interface TrackerHeartbeatPayload extends TrackerContext {
  sessionToken: string;
  seq: number;
  deltaSeconds: number;
}

export interface TrackerServerResponse {
  ok: boolean;
  sessionExpired?: boolean;
}

/**
 * Pure state machine for active learning time accumulation.
 * Separates eligibility, multi-tab leadership, idle/visibility gating,
 * and idempotent sequence numbering from React/DOM side effects.
 */
export class ActiveLearningSessionTracker {
  private readonly context: TrackerContext;
  private readonly generateToken: () => string;
  private sessionToken: string | null = null;
  private seq = 0;
  private activeStartMs: number | null = null;
  private isActivityActive = false;
  private isTabVisible = true;
  private isLeader = true;
  private isIdle = false;
  private pendingRetry: TrackerHeartbeatPayload | null = null;

  constructor(
    context: TrackerContext,
    generateToken: () => string = () =>
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 18)}`
  ) {
    this.context = context;
    this.generateToken = generateToken;
  }

  public isTrackingNow(): boolean {
    return (
      this.isActivityActive &&
      this.isTabVisible &&
      this.isLeader &&
      !this.isIdle
    );
  }

  public setState(
    patch: Partial<{
      isActivityActive: boolean;
      isTabVisible: boolean;
      isLeader: boolean;
      isIdle: boolean;
    }>,
    nowMs: number = Date.now()
  ): TrackerHeartbeatPayload | null {
    const wasTracking = this.isTrackingNow();

    if (typeof patch.isActivityActive === "boolean") {
      this.isActivityActive = patch.isActivityActive;
    }
    if (typeof patch.isTabVisible === "boolean") {
      this.isTabVisible = patch.isTabVisible;
    }
    if (typeof patch.isLeader === "boolean") {
      this.isLeader = patch.isLeader;
    }
    if (typeof patch.isIdle === "boolean") {
      this.isIdle = patch.isIdle;
    }

    const nowTracking = this.isTrackingNow();

    if (!wasTracking && nowTracking) {
      this.activeStartMs = nowMs;
      if (!this.sessionToken) {
        this.sessionToken = this.generateToken();
        this.seq = 0;
        return {
          ...this.context,
          sessionToken: this.sessionToken,
          seq: 0,
          deltaSeconds: 0,
        };
      }
      return null;
    }

    if (wasTracking && !nowTracking) {
      return this.flush(nowMs);
    }

    return null;
  }

  public tick(nowMs: number = Date.now()): TrackerHeartbeatPayload | null {
    if (this.pendingRetry) {
      return this.pendingRetry;
    }

    if (!this.isTrackingNow() || this.activeStartMs === null) {
      return null;
    }

    return this.buildElapsedPayload(nowMs);
  }

  public flush(nowMs: number = Date.now()): TrackerHeartbeatPayload | null {
    if (this.activeStartMs === null) {
      return this.pendingRetry;
    }

    const payload = this.buildElapsedPayload(nowMs);
    if (!this.isTrackingNow()) {
      this.activeStartMs = null;
    }
    return payload ?? this.pendingRetry;
  }

  public handleResponse(
    payload: TrackerHeartbeatPayload,
    response: TrackerServerResponse
  ): void {
    if (response.ok) {
      if (
        this.pendingRetry &&
        this.pendingRetry.sessionToken === payload.sessionToken &&
        this.pendingRetry.seq === payload.seq
      ) {
        this.pendingRetry = null;
      }
      if (response.sessionExpired) {
        this.sessionToken = null;
        this.seq = 0;
        this.pendingRetry = null;
        if (this.isTrackingNow()) {
          this.activeStartMs = Date.now();
        }
      }
      return;
    }

    // Network/transient failure: retain same seq & delta for idempotent retry
    if (payload.deltaSeconds > 0) {
      this.pendingRetry = payload;
    }
  }

  private buildElapsedPayload(nowMs: number): TrackerHeartbeatPayload | null {
    if (this.activeStartMs === null) return null;
    if (!this.sessionToken) {
      this.sessionToken = this.generateToken();
      this.seq = 0;
      this.activeStartMs = nowMs;
      return {
        ...this.context,
        sessionToken: this.sessionToken,
        seq: 0,
        deltaSeconds: 0,
      };
    }

    const rawElapsed = Math.floor((nowMs - this.activeStartMs) / 1000);
    if (rawElapsed < 1) {
      return null;
    }

    const deltaSeconds = Math.min(MAX_DELTA_SECONDS, rawElapsed);
    this.activeStartMs = nowMs;
    this.seq += 1;

    return {
      ...this.context,
      sessionToken: this.sessionToken,
      seq: this.seq,
      deltaSeconds,
    };
  }
}
