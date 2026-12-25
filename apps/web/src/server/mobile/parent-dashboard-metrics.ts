export type ParentDashboardSection =
  | "homework"
  | "results"
  | "fees"
  | "meetings"
  | "announcements"
  | "attendance"
  | "timetable"
  | "examinations"
  | "transportHostel";

export async function resolveParentDashboardSection<T>(
  promise: Promise<T>,
  section: ParentDashboardSection,
  unavailableSections: Set<ParentDashboardSection>,
  fallback: T,
): Promise<T> {
  try {
    return await promise;
  } catch {
    unavailableSections.add(section);
    return fallback;
  }
}
