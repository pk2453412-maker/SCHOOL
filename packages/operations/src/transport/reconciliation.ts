export function reconcilePickupTrip(
  assignedStudents: readonly string[],
  events: readonly { studentId: string; eventType: string }[],
) {
  const history = new Map<string, Set<string>>();
  const conflicts = new Set<string>();
  for (const event of events) {
    const states = history.get(event.studentId) ?? new Set<string>();
    if (states.has(event.eventType)) conflicts.add(event.studentId);
    states.add(event.eventType);
    history.set(event.studentId, states);
  }
  const unresolved: string[] = [];
  const onboard: string[] = [];
  const assigned = new Set(assignedStudents);
  for (const id of new Set([...assigned, ...history.keys()])) {
    const states = history.get(id);
    if (states?.has("BOARDED") && !states.has("DROPPED")) onboard.push(id);
    const absent = states?.size === 1 && states.has("PICKUP_ABSENT");
    const arrived = states?.size === 2 && states.has("BOARDED") && states.has("DROPPED");
    if (!assigned.has(id) || conflicts.has(id) || (!absent && !arrived)) unresolved.push(id);
  }
  return { onboard, unresolved };
}
