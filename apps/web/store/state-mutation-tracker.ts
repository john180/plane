/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

type TTrackedEntity<T> = {
  nextSeq: number;
  confirmedSeq: number;
  confirmedState: T | undefined;
  pending: Map<number, T>;
};

export type TMutationTransition<T> = {
  shouldApply: boolean;
  nextState: T | undefined;
};

/**
 * Tracks concurrent optimistic patches for keyed entities so that:
 * - newer confirmed server responses cannot be overwritten by late older responses,
 * - failed newer requests roll back to the latest still-in-flight request or latest confirmed server state,
 * - late responses cannot resurrect a deleted entity or corrupt a newer round's rollback baseline.
 */
export class OptimisticPatchTracker<T> {
  private entries = new Map<string, TTrackedEntity<T>>();

  begin(id: string, currentState: T | undefined, buildOptimistic: (base: T | undefined) => T) {
    let entry = this.entries.get(id);
    if (!entry) {
      entry = { nextSeq: 0, confirmedSeq: 0, confirmedState: currentState, pending: new Map() };
      this.entries.set(id, entry);
    } else if (this.getLatestPendingSeqAfter(entry, entry.confirmedSeq) === undefined) {
      entry.confirmedState = currentState;
    }

    const seq = ++entry.nextSeq;
    const optimisticState = buildOptimistic(currentState);
    entry.pending.set(seq, optimisticState);
    return { seq, optimisticState };
  }

  resolve(
    id: string,
    seq: number,
    buildConfirmed: (confirmedBase: T | undefined, optimistic: T | undefined) => T
  ): TMutationTransition<T> {
    const entry = this.entries.get(id);
    if (!entry) return { shouldApply: false, nextState: undefined };

    const optimistic = entry.pending.get(seq);
    entry.pending.delete(seq);

    if (seq <= entry.confirmedSeq) {
      return { shouldApply: false, nextState: undefined };
    }

    const confirmed = buildConfirmed(entry.confirmedState, optimistic);
    entry.confirmedSeq = seq;
    entry.confirmedState = confirmed;

    if (this.hasNewerPending(entry, seq)) {
      return { shouldApply: false, nextState: undefined };
    }

    return { shouldApply: true, nextState: confirmed };
  }

  reject(id: string, seq: number): TMutationTransition<T> {
    const entry = this.entries.get(id);
    if (!entry) return { shouldApply: false, nextState: undefined };

    const wasPending = entry.pending.delete(seq);
    if (!wasPending || seq <= entry.confirmedSeq || this.hasNewerPending(entry, seq)) {
      return { shouldApply: false, nextState: undefined };
    }

    const fallbackPendingSeq = this.getLatestPendingSeqAfter(entry, entry.confirmedSeq);
    if (fallbackPendingSeq !== undefined) {
      return { shouldApply: true, nextState: entry.pending.get(fallbackPendingSeq) };
    }

    return { shouldApply: true, nextState: entry.confirmedState };
  }

  markDeleted(id: string) {
    let entry = this.entries.get(id);
    if (!entry) {
      entry = { nextSeq: 0, confirmedSeq: 0, confirmedState: undefined, pending: new Map() };
      this.entries.set(id, entry);
    }
    const deleteSeq = ++entry.nextSeq;
    entry.confirmedSeq = deleteSeq;
    entry.confirmedState = undefined;
    entry.pending.clear();
  }

  private hasNewerPending(entry: TTrackedEntity<T>, seq: number): boolean {
    for (const pendingSeq of entry.pending.keys()) {
      if (pendingSeq > seq) return true;
    }
    return false;
  }

  private getLatestPendingSeqAfter(entry: TTrackedEntity<T>, confirmedSeq: number): number | undefined {
    let latest: number | undefined;
    for (const pendingSeq of entry.pending.keys()) {
      if (pendingSeq > confirmedSeq && (latest === undefined || pendingSeq > latest)) {
        latest = pendingSeq;
      }
    }
    return latest;
  }
}
