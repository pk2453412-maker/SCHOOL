import { useEffect, useRef, useState } from "react";
import { reportActivity, resetActivityTrace } from "./activity-client";
import type { ClientEvent } from "./activity-schema";
type Turn = {
  id: number;
  question: string;
  language: ClientEvent["language"];
  thumbnail?: string;
  lookup?: unknown;
  response: { topicId?: string; answer: Record<ClientEvent["language"], string> };
  generation?: string;
  checkingSchool?: boolean;
  generated?: string;
};
export function useActivityLog(
  turns: Turn[],
  audience: ClientEvent["audience"],
  role: string | undefined,
  disabled: boolean,
) {
  const [transcript, setTranscript] = useState(false);
  const seen = useRef(new Map<number, { start: number; answer: boolean; transcript: boolean }>());
  const send = (event: Partial<ClientEvent>) => {
    if (disabled) return;
    reportActivity({
      turn: String(turns.at(-1)?.id ?? 0),
      audience,
      language: turns.at(-1)?.language ?? "en",
      topic: "",
      role: role ?? "",
      source: "none",
      kind: "handoff",
      outcome: "requested",
      duration: 0,
      transcript: false,
      question: "",
      answer: "",
      ...event,
    });
  };
  useEffect(() => {
    if (disabled) return;
    for (const turn of turns) {
      let state = seen.current.get(turn.id);
      if (!state) {
        state = {
          start: Date.now(),
          answer: false,
          transcript: transcript && !turn.lookup && !turn.thumbnail,
        };
        seen.current.set(turn.id, state);
        send({
          turn: String(turn.id),
          language: turn.language,
          kind: turn.thumbnail ? "image" : "question",
          outcome: "received",
          topic: turn.response.topicId ?? "",
          transcript: state.transcript,
          question: turn.question,
        });
      }
      if (state.answer || turn.generation === "pending" || turn.checkingSchool) continue;
      state.answer = true;
      send({
        turn: String(turn.id),
        language: turn.language,
        kind: "answer",
        outcome: "answered",
        topic: turn.response.topicId ?? "",
        source: turn.thumbnail
          ? "image"
          : turn.generation === "generated"
            ? "gemini"
            : turn.generation === "fallback"
              ? "fallback"
              : turn.response.topicId?.startsWith("school-") || turn.lookup
                ? "school"
                : "faq",
        duration: Math.min(120000, Date.now() - state.start),
        transcript: state.transcript && transcript,
        answer: turn.generated ?? turn.response.answer[turn.language],
      });
    }
  }, [turns, disabled, transcript]);
  function reset() {
    setTranscript(false);
    seen.current.clear();
    if (!disabled) resetActivityTrace();
  }
  return { transcript, setTranscript, send, reset };
}
