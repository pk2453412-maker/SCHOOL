"use client";

import { useState } from "react";
import { BookOpen, CheckCircle2, FileText, Layers, Play, Plus, Video } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from "@arclivo/ui";
import { formatLmsDate, lmsStatusBadgeVariant } from "./formatters";

export function DigitalClassroom({
  classrooms,
}: {
  classrooms: Array<{
    id: string;
    code: string;
    title: string;
    subject?: { name: string; code: string } | null;
    academicClass?: { name: string } | null;
    classSection?: { name: string } | null;
  }>;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {classrooms.map((clr) => (
        <Card key={clr.id} className="transition hover:shadow-sm">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <Badge variant="outline">{clr.code}</Badge>
              <span className="text-xs text-slate-500">
                {clr.academicClass?.name ?? "Class"} {clr.classSection?.name ?? ""}
              </span>
            </div>
            <CardTitle className="mt-2 flex items-center gap-2 text-base">
              <Layers className="h-4 w-4 text-sky-600" />
              {clr.title}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600">
            Subject: <span className="font-medium text-slate-800">{clr.subject?.name ?? "Assigned Subject"}</span>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function CourseCard({
  course,
  onPublish,
  onCopy,
}: {
  course: {
    id: string;
    code: string;
    title: string;
    description?: string | null;
    status: string;
    subject?: { name: string } | null;
    academicClass?: { name: string } | null;
  };
  onPublish?: (id: string) => void;
  onCopy?: (id: string) => void;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="outline">{course.code}</Badge>
          <Badge variant={lmsStatusBadgeVariant(course.status)}>{course.status}</Badge>
        </div>
        <CardTitle className="mt-2 text-base">{course.title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm text-slate-600">
        <p className="line-clamp-2">{course.description ?? "Structured syllabus & digital learning modules."}</p>
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{course.subject?.name ?? "Subject"}</span>
          <span>{course.academicClass?.name ?? "Class"}</span>
        </div>
        {(onPublish || onCopy) && (
          <div className="flex gap-2 pt-2">
            {onPublish && course.status !== "PUBLISHED" && (
              <Button size="sm" onClick={() => onPublish(course.id)}>
                Publish
              </Button>
            )}
            {onCopy && (
              <Button size="sm" variant="outline" onClick={() => onCopy(course.id)}>
                Copy Course
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function SyllabusTree({
  syllabuses,
}: {
  syllabuses: Array<{
    id: string;
    title: string;
    subject?: { name: string } | null;
    completionSummary?: { completionPercentage: number; completedChapters: number; totalChapters: number };
    versions?: Array<{
      chapters: Array<{
        id: string;
        chapterNumber: number;
        title: string;
        topics: Array<{ id: string; title: string }>;
      }>;
    }>;
  }>;
}) {
  return (
    <div className="space-y-4">
      {syllabuses.map((syl) => (
        <Card key={syl.id}>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <BookOpen className="h-4 w-4 text-emerald-600" />
                {syl.title}
              </CardTitle>
              <Badge variant="default">
                {syl.completionSummary?.completionPercentage ?? 0}% Teacher Coverage
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {(syl.versions?.[0]?.chapters ?? []).map((ch) => (
              <div key={ch.id} className="rounded-md border p-3">
                <p className="font-medium text-slate-800">
                  Chapter {ch.chapterNumber}: {ch.title}
                </p>
                <ul className="mt-1 list-disc pl-5 text-xs text-slate-600">
                  {ch.topics.map((tp) => (
                    <li key={tp.id}>{tp.title}</li>
                  ))}
                </ul>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function LessonBuilder({
  onSaveDraft,
}: {
  onSaveDraft?: (payload: { title: string; blocks: Array<{ id: string; type: string; order: number; content: string }> }) => void;
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Digital Lesson Block Builder</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Lesson title (e.g., Rational Numbers Intro)" />
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={4}
          className="w-full rounded-md border border-slate-200 p-2 text-sm"
          placeholder="Enter structured rich lesson text (server sanitized against unsafe scripts)..."
        />
        <Button
          size="sm"
          onClick={() =>
            onSaveDraft?.({
              title: title || "Untitled Lesson",
              blocks: [{ id: "b1", type: "RICH_TEXT", order: 1, content: body || "Lesson notes" }],
            })
          }
        >
          <Plus className="mr-1 h-4 w-4" />
          Save Lesson Revision
        </Button>
      </CardContent>
    </Card>
  );
}

export function LessonReader({
  lesson,
  onMarkCompleted,
}: {
  lesson: {
    id: string;
    title: string;
    summary?: string | null;
    blocks: Array<{ id: string; type: string; title?: string; content?: string }>;
  };
  onMarkCompleted?: (lessonId: string) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>{lesson.title}</CardTitle>
          {onMarkCompleted && (
            <Button size="sm" variant="outline" onClick={() => onMarkCompleted(lesson.id)}>
              <CheckCircle2 className="mr-1 h-4 w-4 text-emerald-600" />
              Mark Lesson Completed
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-sm text-slate-700">
        {lesson.summary && <p className="text-slate-500">{lesson.summary}</p>}
        {lesson.blocks.map((blk) => (
          <div key={blk.id} className="rounded border-l-2 border-sky-500 bg-slate-50 p-3">
            {blk.title && <p className="font-semibold text-slate-900">{blk.title}</p>}
            {blk.content && <p className="mt-1 whitespace-pre-wrap">{blk.content}</p>}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function SecureVideoPlayer({ materialId, title }: { materialId: string; title: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <Video className="h-4 w-4 text-violet-600" />
          Private Stream: {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <video
          controls
          preload="metadata"
          className="w-full rounded-md bg-slate-950"
          src={`/api/v1/school/lms/materials/${materialId}/stream`}
        />
      </CardContent>
    </Card>
  );
}

export function LearningMaterialLibrary({
  materials,
}: {
  materials: Array<{
    id: string;
    title: string;
    materialKind: string;
    status: string;
    createdAt: string | Date;
    subject?: { name: string } | null;
  }>;
}) {
  return (
    <div className="space-y-3">
      {materials.map((mat) => (
        <div key={mat.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm">
          <div className="flex items-center gap-3">
            {mat.materialKind === "VIDEO" ? <Play className="h-4 w-4 text-violet-600" /> : <FileText className="h-4 w-4 text-sky-600" />}
            <div>
              <p className="font-medium text-slate-900">{mat.title}</p>
              <p className="text-xs text-slate-500">
                {mat.subject?.name ?? "Subject"} · {mat.materialKind} · {formatLmsDate(mat.createdAt)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={lmsStatusBadgeVariant(mat.status)}>{mat.status}</Badge>
            <a
              href={`/api/v1/school/lms/materials/${mat.id}/stream`}
              className="rounded border px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Open Secure Resource
            </a>
          </div>
        </div>
      ))}
    </div>
  );
}

export function LessonPlanEditor({
  plans,
}: {
  plans: Array<{
    id: string;
    title: string;
    planGranularity: string;
    plannedDate: string | Date;
    status: string;
    teachingMethod?: string | null;
  }>;
}) {
  return (
    <div className="space-y-3">
      {plans.map((p) => (
        <Card key={p.id}>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-4 text-sm">
            <div>
              <p className="font-medium text-slate-900">{p.title}</p>
              <p className="text-xs text-slate-500">
                {p.planGranularity} · Planned {formatLmsDate(p.plannedDate)} · {p.teachingMethod ?? "Guided Lesson"}
              </p>
            </div>
            <Badge variant={lmsStatusBadgeVariant(p.status)}>{p.status}</Badge>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
