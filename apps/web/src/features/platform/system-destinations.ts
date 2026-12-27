import { platformNavigation } from "./platform-navigation";

export function systemDestinations(keys: ReadonlySet<string>) {
  return platformNavigation.find(group => group.id === "system-settings")!.items
    .filter(item => !item.permission || keys.has(item.permission));
}

export function overallHealth(statuses: readonly string[]) {
  if (statuses.some(status => status === "UNAVAILABLE" || status === "DEGRADED")) return "DEGRADED";
  return statuses.length && statuses.every(status => status === "HEALTHY") ? "HEALTHY" : "UNKNOWN";
}
