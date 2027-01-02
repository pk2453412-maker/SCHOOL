import type { ClientEvent } from "./activity-schema";
let conversation: string | undefined;
export function resetActivityTrace() {
  conversation = undefined;
}
export function activityTrace() {
  if (typeof window === "undefined") return "";
  return (conversation ??= crypto.randomUUID());
}
export function activityHeaders(turn?: number) {
  return {
    "x-support-conversation": activityTrace(),
    ...(turn === undefined ? {} : { "x-support-turn": String(turn) }),
  };
}
export function reportActivity(event: Omit<ClientEvent, "id" | "conversation">) {
  if (typeof window === "undefined") return;
  void Promise.resolve(
    fetch("/api/v1/public/assistant-activity", {
      method: "POST",
      credentials: "same-origin",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...event,
        question: event.transcript && event.kind === "question" ? event.question.slice(0, 300) : "",
        answer: event.transcript && event.kind === "answer" ? event.answer.slice(0, 2400) : "",
        id: crypto.randomUUID(),
        conversation: activityTrace(),
      }),
    }),
  ).catch(() => {});
}
