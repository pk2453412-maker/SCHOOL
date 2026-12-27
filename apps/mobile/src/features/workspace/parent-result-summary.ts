export interface ParentPublishedResultRecord {
  id: string;
  examination?: { name?: string | null } | null;
  academicClass?: { name?: string | null } | null;
  overallGrade?: string | null;
  status?: string;
  percentage?: string | number | null;
}

export function summarizeParentPublishedResult(result: ParentPublishedResultRecord) {
  return {
    id: result.id,
    title: result.examination?.name?.trim() || "Published result",
    subtitle: result.academicClass?.name?.trim() || "Academic result",
    outcome:
      result.status &&
      ["ABSENT", "INCOMPLETE", "EXEMPTED", "NOT_APPLICABLE", "WITHHELD"].includes(result.status)
        ? result.status.replaceAll("_", " ")
        : result.overallGrade?.trim() ||
          (result.percentage !== null && result.percentage !== undefined
            ? `${result.percentage}%`
            : "Published"),
  };
}
