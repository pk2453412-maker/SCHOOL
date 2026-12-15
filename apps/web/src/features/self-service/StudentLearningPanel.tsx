"use client";

import { useCallback, useEffect, useState } from "react";
import { portalApi } from "@arclivo/api-client";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";

type Course = {
  id: string;
  branchId: string;
  classroomId: string | null;
  title: string;
  description: string | null;
  subject: { id: string; name: string; code: string } | null;
};

type Lesson = {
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

type LearningMaterial = {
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

function getLessonBlocks(lesson: Lesson): LessonBlock[] {
  const blocks = lesson.revisions[0]?.blocksJson;
  if (!Array.isArray(blocks)) return [];
  return blocks.filter(
    (block): block is LessonBlock =>
      typeof block === "object" &&
      block !== null &&
      "id" in block &&
      typeof block.id === "string" &&
      "type" in block &&
      typeof block.type === "string",
  );
}

export function StudentLearningPanel({ studentId }: { studentId?: string }) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [materials, setMaterials] = useState<LearningMaterial[]>([]);
  const [expandedLessonId, setExpandedLessonId] = useState<string | null>(null);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [loadingLessons, setLoadingLessons] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCourses = useCallback(
    async (signal?: AbortSignal) => {
      const studentQuery = studentId ? `?studentId=${encodeURIComponent(studentId)}` : "";
      const result = await portalApi.get<{ courses: Course[] }>(
        `/api/v1/school/lms/courses${studentQuery}`,
        { signal },
      );
      setCourses(result.courses);
    },
    [studentId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setCourses([]);
      setSelectedCourseId(null);
      setError(null);
      setLoadingCourses(true);
      return loadCourses(controller.signal);
    })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause.message : "Courses could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingCourses(false);
      });
    return () => controller.abort();
  }, [loadCourses]);

  const selectedCourse = courses.find((course) => course.id === selectedCourseId) ?? null;

  useEffect(() => {
    const controller = new AbortController();
    if (!selectedCourse) {
      void Promise.resolve().then(() => {
        if (controller.signal.aborted) return;
        setLessons([]);
        setMaterials([]);
        setExpandedLessonId(null);
      });
      return () => controller.abort();
    }

    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setLoadingLessons(true);
      setError(null);
      setLessons([]);
      setMaterials([]);
      setExpandedLessonId(null);
    });
    const studentQuery = studentId ? `&studentId=${encodeURIComponent(studentId)}` : "";
    void Promise.all([
      portalApi.get<{ lessons: Lesson[] }>(
        `/api/v1/school/lms/lessons?courseId=${encodeURIComponent(selectedCourse.id)}${studentQuery}`,
        { signal: controller.signal },
      ),
      selectedCourse.subject
        ? portalApi.get<{ materials: LearningMaterial[] }>(
            `/api/v1/school/lms/materials?subjectId=${encodeURIComponent(selectedCourse.subject.id)}${studentQuery}`,
            { signal: controller.signal },
          )
        : Promise.resolve({ materials: [] }),
    ])
      .then(([lessonResult, materialResult]) => {
        setLessons(lessonResult.lessons);
        setMaterials(
          materialResult.materials.filter(
            (material) =>
              material.branchId === selectedCourse.branchId &&
              material.subjectId === selectedCourse.subject?.id &&
              material.classroomId === selectedCourse.classroomId,
          ),
        );
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(
            cause instanceof Error ? cause.message : "Learning content could not be loaded.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingLessons(false);
      });
    return () => controller.abort();
  }, [selectedCourse, studentId]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>My courses</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {loadingCourses ? (
          <p role="status" className="text-muted-foreground text-sm">
            Loading courses…
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        ) : null}
        {!loadingCourses && courses.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No published courses are available for your active enrollment.
          </p>
        ) : null}
        <ul className="space-y-3">
          {courses.map((course) => (
            <li key={course.id} className="rounded-lg border p-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <h3 className="font-medium">{course.title}</h3>
                  {course.subject ? (
                    <p className="text-muted-foreground text-sm">
                      {course.subject.name} · {course.subject.code}
                    </p>
                  ) : null}
                  {course.description ? (
                    <p className="text-muted-foreground text-sm">{course.description}</p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-expanded={selectedCourseId === course.id}
                  onClick={() =>
                    setSelectedCourseId((current) => (current === course.id ? null : course.id))
                  }
                >
                  {selectedCourseId === course.id ? "Hide lessons" : "View lessons"}
                </Button>
              </div>
              {selectedCourseId === course.id ? (
                <div className="mt-4 space-y-3 border-t pt-3">
                  {loadingLessons ? (
                    <p role="status" className="text-muted-foreground text-sm">
                      Loading published lessons…
                    </p>
                  ) : null}
                  {!loadingLessons && lessons.length === 0 ? (
                    <p className="text-muted-foreground text-sm">
                      No published lessons are available in this course.
                    </p>
                  ) : null}
                  <ul className="space-y-2">
                    {lessons.map((lesson) => {
                      const expanded = expandedLessonId === lesson.id;
                      const blocks = getLessonBlocks(lesson);
                      return (
                        <li key={lesson.id} className="bg-muted/40 rounded-md p-3">
                          <Button
                            type="button"
                            variant="ghost"
                            className="h-auto w-full justify-start px-0 text-left whitespace-normal"
                            aria-expanded={expanded}
                            onClick={() =>
                              setExpandedLessonId((current) =>
                                current === lesson.id ? null : lesson.id,
                              )
                            }
                          >
                            {lesson.title}
                          </Button>
                          {expanded ? (
                            <div className="mt-2 space-y-2 text-sm">
                              {lesson.summary ? (
                                <p className="text-muted-foreground">{lesson.summary}</p>
                              ) : null}
                              {blocks.map((block) =>
                                block.title || block.content ? (
                                  <section key={block.id} className="space-y-1">
                                    {block.title ? (
                                      <h4 className="font-medium">{block.title}</h4>
                                    ) : null}
                                    {block.content ? (
                                      <p className="whitespace-pre-wrap">{block.content}</p>
                                    ) : null}
                                  </section>
                                ) : null,
                              )}
                            </div>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                  <section className="space-y-2 border-t pt-3">
                    <h4 className="font-medium">Course materials</h4>
                    {materials.length === 0 ? (
                      <p className="text-muted-foreground text-sm">
                        No published materials are available for this course.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {materials.map((material) => {
                          const streamUrl = `/api/v1/school/lms/materials/${encodeURIComponent(material.id)}/stream${studentId ? `?studentId=${encodeURIComponent(studentId)}` : ""}`;
                          if (material.fileAsset?.mimeType.startsWith("video/")) {
                            return (
                              <li key={material.id} className="space-y-2">
                                <p className="text-sm font-medium">{material.title}</p>
                                {material.description ? (
                                  <p className="text-muted-foreground text-sm">
                                    {material.description}
                                  </p>
                                ) : null}
                                <video
                                  controls
                                  preload="metadata"
                                  className="w-full rounded-md"
                                  src={streamUrl}
                                  aria-label={material.title}
                                />
                              </li>
                            );
                          }

                          const safeExternalUrl =
                            material.externalUrl?.startsWith("https://") &&
                            !material.externalUrl.includes("\n")
                              ? material.externalUrl
                              : null;
                          return (
                            <li key={material.id} className="flex flex-wrap gap-3 text-sm">
                              {material.fileAsset ? (
                                <a
                                  className="text-primary underline"
                                  href={streamUrl}
                                  download={material.fileAsset.originalFilename}
                                >
                                  Download {material.title}
                                </a>
                              ) : null}
                              {safeExternalUrl ? (
                                <a
                                  className="text-primary underline"
                                  href={safeExternalUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  Open {material.title}
                                </a>
                              ) : null}
                              {!material.fileAsset && !safeExternalUrl ? (
                                <span>{material.title}</span>
                              ) : null}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
