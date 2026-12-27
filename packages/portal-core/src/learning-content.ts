export type LearningCourse = {
  id: string;
  branchId: string;
  classroomId: string | null;
  title: string;
  description: string | null;
  subject: { id: string; name: string; code: string } | null;
};

export type LearningLesson = {
  id: string;
  title: string;
  summary: string | null;
  revisions: Array<{ blocksJson: unknown }>;
};

type LessonBlock = {
  id: string;
  type: string;
  title?: string;
  content?: string;
};

export type LearningMaterial = {
  id: string;
  branchId: string;
  classroomId: string | null;
  subjectId: string;
  title: string;
  description: string | null;
  materialKind: string;
  externalUrl: string | null;
  fileAsset: {
    originalFilename: string;
    mimeType: string;
  } | null;
};

export function getLessonBlocks(lesson: LearningLesson): LessonBlock[] {
  const blocks = lesson.revisions[0]?.blocksJson;
  if (!Array.isArray(blocks)) return [];
  return blocks.filter(
    (block): block is LessonBlock =>
      typeof block === "object" &&
      block !== null &&
      "id" in block &&
      typeof block.id === "string" &&
      "type" in block &&
      typeof block.type === "string" &&
      (!("title" in block) || typeof block.title === "string") &&
      (!("content" in block) || typeof block.content === "string"),
  );
}
export function materialsForCourse(course: LearningCourse, materials: LearningMaterial[]) {
  return materials.filter(
    (material) =>
      material.branchId === course.branchId &&
      material.subjectId === course.subject?.id &&
      material.classroomId === course.classroomId,
  );
}

export function learningLink(value: string | null) {
  if (!value || !/^https:\/\/[^\s]+$/i.test(value)) return null;
  try {
    const url = new URL(value);
    return url.hostname && !url.username && !url.password ? value : null;
  } catch {
    return null;
  }
}
