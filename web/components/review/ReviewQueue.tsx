"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import type { MinimalPair, ReviewItem, Score, SentencePrompt } from "@/lib/types";

interface ReviewSummary {
  totalWords: number;
  mastered: number;
}

interface ReviewResponse {
  items: ReviewItem[];
  summary: ReviewSummary;
  meta: {
    limit: number;
    includeNew: boolean;
    focusTag?: string;
    generatedAt: string;
  };
}

type FetchState<T> =
  | { status: "idle" | "loading"; data: null; error: null }
  | { status: "success"; data: T; error: null }
  | { status: "error"; data: null; error: string };

type ContextState<T> = {
  status: "idle" | "loading" | "ready" | "error";
  data: T;
  message?: string;
};

const defaultState: FetchState<ReviewResponse> = { status: "idle", data: null, error: null };

const SCORE_LABELS: Record<Score, string> = {
  0: "もう一回",
  1: "惜しい",
  2: "OK",
};

interface AttemptState {
  word: string;
  status: "idle" | "pending" | "success" | "error";
  message?: string;
}

const initialAttempt: AttemptState = { word: "", status: "idle" };

const EMPTY_PAIR_MAP = Object.freeze({}) as Record<string, MinimalPair[]>;
const EMPTY_SENTENCE_MAP = Object.freeze({}) as Record<string, SentencePrompt[]>;

const formatDate = (value: string | undefined) => {
  if (!value) return "未学習";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("ja-JP", {
    month: "short",
    day: "numeric",
  }).format(date);
};

const formatGeneratedAt = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("ja-JP", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

export function ReviewQueue() {
  const [state, setState] = useState<FetchState<ReviewResponse>>(defaultState);
  const [attemptState, setAttemptState] = useState<AttemptState>(initialAttempt);
  const [pairState, setPairState] = useState<ContextState<Record<string, MinimalPair[]>>>(
    {
      status: "idle",
      data: EMPTY_PAIR_MAP,
    },
  );
  const [sentenceState, setSentenceState] = useState<ContextState<Record<string, SentencePrompt[]>>>(
    {
      status: "idle",
      data: EMPTY_SENTENCE_MAP,
    },
  );

  const loadQueue = useCallback(async () => {
    setState({ status: "loading", data: null, error: null });
    try {
      const response = await fetch("/api/review?limit=15&includeNew=1", {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = (await response.json()) as ReviewResponse;
      setState({ status: "success", data, error: null });
    } catch (error) {
      setState({
        status: "error",
        data: null,
        error: error instanceof Error ? error.message : "不明なエラー",
      });
    }
  }, []);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  useEffect(() => {
    const fetchPairs = async () => {
      setPairState((current) => ({ ...current, status: "loading" }));
      try {
        const response = await fetch("/api/pairs", {
          method: "GET",
          headers: { "Content-Type": "application/json" },
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const payload = (await response.json()) as { items: MinimalPair[] };
        const map: Record<string, MinimalPair[]> = {};
        for (const pair of payload.items) {
          for (const word of [pair.wordA, pair.wordB]) {
            if (!map[word]) {
              map[word] = [];
            }
            map[word].push(pair);
          }
        }

        setPairState({ status: "ready", data: map });
      } catch (error) {
        console.error("Failed to load minimal pairs", error);
        setPairState({
          status: "error",
          data: EMPTY_PAIR_MAP,
          message: error instanceof Error ? error.message : "不明なエラー",
        });
      }
    };

    const fetchSentences = async () => {
      setSentenceState((current) => ({ ...current, status: "loading" }));
      try {
        const response = await fetch("/api/sentences", {
          method: "GET",
          headers: { "Content-Type": "application/json" },
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const payload = (await response.json()) as { items: SentencePrompt[] };
        const map: Record<string, SentencePrompt[]> = {};
        for (const entry of payload.items) {
          const key = entry.word.toLowerCase();
          if (!map[key]) {
            map[key] = [];
          }
          map[key].push(entry);
        }

        setSentenceState({ status: "ready", data: map });
      } catch (error) {
        console.error("Failed to load sentences", error);
        setSentenceState({
          status: "error",
          data: EMPTY_SENTENCE_MAP,
          message: error instanceof Error ? error.message : "不明なエラー",
        });
      }
    };

    void fetchPairs();
    void fetchSentences();
  }, []);

  const handleAttempt = useCallback(
    async (word: string, score: Score) => {
      setAttemptState({ word, status: "pending" });
      try {
        const response = await fetch("/api/attempt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ word, score }),
        });

        if (!response.ok) {
          const payload = await response.json().catch(() => null);
          const message = payload?.error ?? `HTTP ${response.status}`;
          throw new Error(message);
        }

        setAttemptState({ word, status: "success", message: "結果を記録しました" });
        await loadQueue();
      } catch (error) {
        setAttemptState({
          word,
          status: "error",
          message: error instanceof Error ? error.message : "エラーが発生しました",
        });
      }
    },
    [loadQueue],
  );

  const reviewContent = useMemo(() => {
    if (state.status === "loading" || state.status === "idle") {
      return <p className="muted">復習キューを読み込み中…</p>;
    }

    if (state.status === "error") {
      return (
        <div className="error">
          <p>復習キューの取得に失敗しました。</p>
          <p className="muted">{state.error}</p>
          <button type="button" onClick={() => void loadQueue()}>
            再読み込み
          </button>
        </div>
      );
    }

    // state.status が success のときのみ data は存在する、という前提を
    // TypeScript に明示するためのガード。実行時の null 参照も防止する。
    if (state.status !== "success" || !state.data) {
      return null;
    }

    const { items } = state.data;

    if (items.length === 0) {
      return <p>現在取り組む単語はありません。お疲れさまでした！</p>;
    }

    const pairMap = pairState.data;
    const sentenceMap = sentenceState.data;

    return (
      <ul className="queue">
        {items.map((item) => {
          const pairs = pairMap[item.word] ?? [];
          const sentences = sentenceMap[item.word.toLowerCase()] ?? [];

          return (
            <li key={item.word} className="card">
            <header className="cardHeader">
              <div>
                <span className="word">{item.word}</span>
                <span className={`badge ${item.due ? "due" : "new"}`}>
                  {item.due ? "復習" : "新出"}
                </span>
              </div>
              <small className="meta">Box {item.box}・次回 {formatDate(item.nextReview)}</small>
            </header>

            {item.tags.length > 0 && (
              <p className="tags">{item.tags.join(" / ")}</p>
            )}

            <dl className="stats">
              <div>
                <dt>連続正解</dt>
                <dd>{item.correctStreak}</dd>
              </div>
              <div>
                <dt>これまでの試行</dt>
                <dd>{item.totalAttempts}</dd>
              </div>
            </dl>

            {(pairs.length > 0 || sentences.length > 0) && (
              <div className="context">
                {pairs.length > 0 && (
                  <div className="contextBlock">
                    <h3>最小ペア</h3>
                    <ul>
                      {pairs.map((pair) => (
                        <li key={pair.key}>
                          <span className="pairWord">{pair.wordA}</span>
                          <span className="pairDivider">vs</span>
                          <span className="pairWord">{pair.wordB}</span>
                          <small className="pairFocus">{pair.focus}</small>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {sentences.length > 0 && (
                  <div className="contextBlock">
                    <h3>短い文で練習</h3>
                    <ul>
                      {sentences.map((sentence) => (
                        <li key={sentence.sentence}>{sentence.sentence}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <div className="actions">
              {([0, 1, 2] as const).map((score) => {
                const isPending = attemptState.word === item.word && attemptState.status === "pending";
                return (
                  <button
                    key={score}
                    className={`actionBtn score-${score}`}
                    type="button"
                    disabled={isPending}
                    onClick={() => void handleAttempt(item.word, score)}
                  >
                    {SCORE_LABELS[score]}
                  </button>
                );
              })}
            </div>

            {attemptState.word === item.word && attemptState.status !== "idle" && (
              <p
                className={`attemptMessage ${attemptState.status === "error" ? "errorText" : "successText"}`}
                role={attemptState.status === "error" ? "alert" : undefined}
              >
                {attemptState.message}
              </p>
            )}
            </li>
          );
        })}
      </ul>
    );
  }, [attemptState, handleAttempt, loadQueue, pairState, sentenceState, state]);

  const summary = state.status === "success" ? state.data.summary : null;
  const generatedAt = state.status === "success" ? formatGeneratedAt(state.data.meta.generatedAt) : null;

  return (
    <section className="reviewSection">
      <div className="sectionHeader">
        <h2>今日の復習</h2>
        {summary && (
          <p className="summary">
            収録語 {summary.totalWords}・マスター {summary.mastered}
            {generatedAt ? `（${generatedAt} 更新）` : null}
          </p>
        )}
      </div>
      {reviewContent}
    </section>
  );
}

export default ReviewQueue;
