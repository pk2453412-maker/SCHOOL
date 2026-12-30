import { it, expect } from "vitest";
import {
  answerPublicProductQuestion as ask,
  type ProductAssistantAnswer,
} from "./assistant-engine";
import { guideRoute } from "./guide-routing";
import { scopeReminder } from "./support-flows";
import { suggestDepartment } from "./visitor-departments";
import { launchCases } from "./launch-cases.fixture";

function evaluate(conversation: string, channel: "admin" | "owner" | "public") {
  let active: ProductAssistantAnswer | undefined;
  let action = "",
    department = "";
  for (const text of conversation.split(" / ")) {
    const result: ProductAssistantAnswer = ask(
      text,
      active?.topicId,
      channel === "public" ? "visitor" : channel,
      active?.device,
      active?.role,
    );
    const route = guideRoute(text, result, channel, false, active?.topicId, true);
    action = route.adminTopic
      ? "admin:" + route.adminTopic
      : route.ownerTopic
        ? "owner:" + route.ownerTopic
        : route.lookup
          ? "lookup:" + route.lookup
          : route.schoolTopic
            ? "school:" + route.schoolTopic
            : result.blockedPromptInjection
              ? "block"
              : result.answer === scopeReminder
                ? "scope"
                : (result.topicId ?? "unmatched");
    department = suggestDepartment(text, result.topicId);
    if (result.topicId) active = result;
  }
  return { action, department };
}

it("checks 150 new multilingual conversations against the launch thresholds", () => {
  expect(launchCases).toHaveLength(50);
  let handoffs = 0;
  const misroutes: string[] = [];
  for (const lang of ["en", "hi", "hinglish"] as const) {
    const misses: string[] = [];
    for (const [expected, team, en, hi, hinglish] of launchCases) {
      const conversation = { en, hi, hinglish }[lang];
      const channel = expected.startsWith("owner:")
        ? "owner"
        : expected.startsWith("admin:")
          ? "admin"
          : "public";
      const { action, department } = evaluate(conversation, channel);
      if (action !== expected) misses.push([conversation, expected, action].join(" → "));
      if (["scope", "block"].includes(expected) || expected.startsWith("lookup:"))
        expect.soft(action, conversation).toBe(expected);
      if (team) {
        handoffs++;
        if (team !== department) misroutes.push([conversation, team, department].join(" → "));
      }
    }
    console.info(lang, 50 - misses.length, "/50", misses);
    expect.soft(misses.length).toBeLessThanOrEqual(5);
  }
  console.info("handoffs", handoffs - misroutes.length, "/", handoffs, misroutes);
  expect(handoffs).toBeGreaterThan(0);
  expect(misroutes.length / handoffs).toBeLessThanOrEqual(0.05);
});
