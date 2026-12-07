"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { clockOffsetMs, matchApi, type Match } from "@/lib/match";
import { makeGhost, type Ghost } from "@/lib/ghost";

export type QueueState = "idle" | "searching" | "matched" | "error";

const SEARCH_EVERY_MS = 2000;
const POLL_EVERY_MS = 1500;

/**
 * Real 1v1 matchmaking. While searching it calls find_match every ~2s (that
 * call is also the "I'm still here" heartbeat). Once paired it follows the
 * match row through realtime, with polling as a fallback, reports this
 * player's reps as they happen, and submits the final score. If nobody turns
 * up, playGhost() swaps in a made-up opponent that behaves like a real match.
 */
export function useMatch() {
  const [supabase] = useState(() => createClient());
  const [queue, setQueue] = useState<QueueState>("idle");
  const [match, setMatch] = useState<Match | null>(null);
  const [offsetMs, setOffsetMs] = useState(0);
  const [searchStartedAt, setSearchStartedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ghost, setGhost] = useState<Ghost | null>(null);

  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const matchIdRef = useRef<string | null>(null);
  const queueRef = useRef<QueueState>("idle");
  /** Swapping to a made-up opponent: stop asking for real ones. */
  const leavingRef = useRef(false);
  const reportState = useRef<{ inflight: boolean; want: number; sent: number }>({ inflight: false, want: 0, sent: 0 });

  const setQueueBoth = (q: QueueState) => {
    queueRef.current = q;
    setQueue(q);
  };

  const apply = useCallback((m: Match) => {
    setMatch((prev) => {
      // Keep the newest view; reps only ever go up, so never step backwards.
      if (prev && prev.id === m.id) {
        return { ...m, a_reps: Math.max(prev.a_reps, m.a_reps), b_reps: Math.max(prev.b_reps, m.b_reps) };
      }
      return m;
    });
  }, []);

  const stopFollowing = useCallback(() => {
    if (pollTimer.current) clearInterval(pollTimer.current);
    pollTimer.current = null;
    if (channelRef.current) supabase.removeChannel(channelRef.current);
    channelRef.current = null;
  }, [supabase]);

  const stopSearching = useCallback(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = null;
  }, []);

  const follow = useCallback(
    (m: Match) => {
      stopFollowing();
      matchIdRef.current = m.id;
      channelRef.current = supabase
        .channel(`match-${m.id}`)
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "matches", filter: `id=eq.${m.id}` },
          (payload) => {
            const row = payload.new as Omit<Match, "server_now" | "side" | "duration_s">;
            setMatch((prev) => (prev ? { ...prev, ...row, a_reps: Math.max(prev.a_reps, row.a_reps), b_reps: Math.max(prev.b_reps, row.b_reps) } : prev));
          }
        )
        .subscribe();
      pollTimer.current = setInterval(async () => {
        if (!matchIdRef.current) return;
        try {
          const { match: fresh } = await matchApi.get(supabase, matchIdRef.current);
          apply(fresh);
          if (fresh.status === "finished" || fresh.status === "cancelled") stopFollowing();
        } catch {
          // Transient network error: the next poll will retry.
        }
      }, POLL_EVERY_MS);
    },
    [apply, stopFollowing, supabase]
  );

  const search = useCallback(() => {
    stopSearching();
    stopFollowing();
    setError(null);
    setMatch(null);
    setGhost(null);
    leavingRef.current = false;
    matchIdRef.current = null;
    reportState.current = { inflight: false, want: 0, sent: 0 };
    setSearchStartedAt(Date.now());
    setQueueBoth("searching");

    const tick = async () => {
      if (queueRef.current !== "searching") return;
      try {
        const { match: m, sentAt, receivedAt } = await matchApi.find(supabase);
        if (queueRef.current !== "searching") return;
        setOffsetMs(clockOffsetMs(m, sentAt, receivedAt));
        setMatch(m);
        if (m.status === "matched") {
          setQueueBoth("matched");
          follow(m);
          return;
        }
        if (leavingRef.current) return;
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        if (leavingRef.current) return;
      }
      // A little jitter so two searching phones don't keep colliding.
      searchTimer.current = setTimeout(tick, SEARCH_EVERY_MS + Math.random() * 500);
    };
    tick();
  }, [follow, stopFollowing, stopSearching, supabase]);

  const cancel = useCallback(async () => {
    const wasSearching = queueRef.current === "searching";
    stopSearching();
    stopFollowing();
    setQueueBoth("idle");
    setMatch(null);
    setGhost(null);
    matchIdRef.current = null;
    if (wasSearching) {
      try {
        await matchApi.cancel(supabase);
      } catch {
        // Not fatal: a stale waiting row stops being matched after ~12s.
      }
    }
  }, [stopFollowing, stopSearching, supabase]);

  /** Nobody came: leave the queue and fight a made-up opponent instead. */
  const playGhost = useCallback(
    async (myRegion: string, waitingId: string | null) => {
      if (queueRef.current !== "searching" || leavingRef.current) return;
      leavingRef.current = true;
      stopSearching();
      try {
        await matchApi.cancel(supabase);
        // A real player may have joined just before we left the queue. They come first.
        if (waitingId) {
          const { match: m, sentAt, receivedAt } = await matchApi.get(supabase, waitingId);
          if (m.status === "matched" && queueRef.current === "searching") {
            setOffsetMs(clockOffsetMs(m, sentAt, receivedAt));
            setMatch(m);
            setQueueBoth("matched");
            follow(m);
            return;
          }
        }
      } catch {
        // Not fatal: a stale waiting row stops being matched after ~12s.
      }
      if (queueRef.current !== "searching") return; // Cancelled while we asked.
      const g = makeGhost(myRegion);
      setOffsetMs(0);
      setGhost(g);
      setMatch(g.match);
      setQueueBoth("matched");
    },
    [follow, stopSearching, supabase]
  );

  // The made-up opponent's push-ups, on the same clock as the battle.
  useEffect(() => {
    if (!ghost) return;
    const start = new Date(ghost.match.starts_at!).getTime();
    const t = setInterval(() => {
      const done = ghost.repAtMs.filter((ms) => start + ms <= Date.now()).length;
      setMatch((prev) => (prev?.id === "ghost" && prev.b_reps < done ? { ...prev, b_reps: done } : prev));
      if (done === ghost.repAtMs.length) clearInterval(t);
    }, 50);
    return () => clearInterval(t);
  }, [ghost]);

  /** Send my rep count; only the newest number matters, so calls coalesce. */
  const reportReps = useCallback(
    async (reps: number) => {
      const id = matchIdRef.current;
      const st = reportState.current;
      st.want = Math.max(st.want, reps);
      if (!id || st.inflight) return;
      st.inflight = true;
      try {
        while (st.sent < st.want) {
          const n = st.want;
          const { match: m } = await matchApi.report(supabase, id, n);
          st.sent = n;
          apply(m);
        }
      } catch {
        // Ignore; the final finish_match call carries the full count anyway.
      } finally {
        st.inflight = false;
      }
    },
    [apply, supabase]
  );

  const finish = useCallback(
    async (reps: number): Promise<Match | null> => {
      if (ghost) {
        const theirs = ghost.repAtMs.length;
        const over: Match = {
          ...ghost.match,
          status: "finished",
          a_reps: reps,
          b_reps: theirs,
          a_done: true,
          b_done: true,
          winner: reps > theirs ? "me" : reps < theirs ? "ghost" : null,
        };
        setMatch(over);
        // Only the player's own push-ups are saved.
        try {
          const { error: saveError } = await supabase.rpc("submit_session", {
            p_reps: reps,
            p_duration_s: ghost.match.duration_s,
            p_client_meta: {
              source: "web",
              opponent: "ghost",
              opponent_name: ghost.match.b_name,
              opponent_region: ghost.match.b_region,
              opponent_reps: theirs,
            },
          });
          return saveError ? null : over;
        } catch {
          return null;
        }
      }
      const id = matchIdRef.current;
      if (!id) return null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const { match: m } = await matchApi.finish(supabase, id, reps);
          apply(m);
          return m;
        } catch {
          await new Promise((r) => setTimeout(r, 800));
        }
      }
      return null;
    },
    [apply, ghost, supabase]
  );

  // Leave the queue if the page closes mid-search.
  useEffect(() => {
    return () => {
      stopSearching();
      stopFollowing();
      if (queueRef.current === "searching") matchApi.cancel(supabase).catch(() => {});
    };
  }, [stopFollowing, stopSearching, supabase]);

  return { queue, match, offsetMs, searchStartedAt, error, ghost, search, cancel, playGhost, reportReps, finish };
}
