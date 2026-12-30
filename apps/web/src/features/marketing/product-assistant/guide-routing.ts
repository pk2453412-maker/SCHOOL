import { lookupIntent } from "@/features/verified-support/lookup";
import { ownerIntent } from "./owner-guide";
import { adminIntent } from "./admin-guide";
import { schoolIntent } from "./school-guide";
import type { ProductAssistantAnswer } from "./assistant-engine";

type Channel = "public" | "owner" | "admin" | "guide";
// The caller selects the channel from the mounted, authorized surface. A role in
// the question cannot select a workspace tool.
export function guideRoute(
  question: string,
  response: ProductAssistantAnswer,
  channel: Channel,
  selected = false,
  previous?: string,
  portal = false,
) {
  if (response.blockedPromptInjection) return {};
  if (channel === "owner") return { ownerTopic: ownerIntent(question) };
  if (channel === "admin") return { adminTopic: adminIntent(question) };
  if (channel !== "public") return {};
  const lookup = portal ? lookupIntent(question) : undefined;
  const schoolTopic =
    !lookup && response.topicId !== "school-payment"
      ? schoolIntent(question, selected, previous)
      : undefined;
  return { lookup, schoolTopic };
}
