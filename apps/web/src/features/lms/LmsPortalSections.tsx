"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";
import { LMSDashboard, type LmsOverviewData } from "./LMSDashboard";
import {
  DigitalClassroom,
  CourseCard,
  LearningMaterialLibrary,
  LessonBuilder,
  LessonPlanEditor,
  SyllabusTree,
} from "./LmsContentComponents";
import {
  AssignmentSubmissionForm,
  AssignmentWizard,
  GradingRubricEditor,
  HomeworkEditor,
  LMSReportFilters,
  LearningCalendar,
  LearningDiscussion,
  QuestionBankTable,
  QuizBuilder,
  SubmissionReviewTable,
} from "./HomeworkQuizComponents";

export type LmsPortalSectionKey =
  | "overview"
  | "classrooms"
  | "courses"
  | "syllabus"
  | "lessons"
  | "materials"
  | "lesson-plans"
  | "homework"
  | "assignments"
  | "submissions"
  | "grading"
  | "question-bank"
  | "quizzes"
  | "quiz-results"
  | "discussions"
  | "calendar"
  | "progress"
  | "analytics"
  | "reports";

const DEFAULT_OVERVIEW: LmsOverviewData = {
  accessMode: "SCHOOL_ADMIN",
  classroomsCount: 0,
  coursesCount: 0,
  publishedLessonsCount: 0,
  materialsCount: 0,
  assignmentsCount: 0,
  quizzesCount: 0,
  pendingGradingCount: 0,
  lmsStorageUsedBytes: 0,
};

export function LmsPortalView({ section }: { section: LmsPortalSectionKey }) {
  const [overview, setOverview] = useState<LmsOverviewData>(DEFAULT_OVERVIEW);
  const [classrooms, setClassrooms] = useState<never[]>([]);
  const [courses, setCourses] = useState<never[]>([]);
  const [syllabuses, setSyllabuses] = useState<never[]>([]);
  const [materials, setMaterials] = useState<never[]>([]);
  const [lessonPlans, setLessonPlans] = useState<never[]>([]);
  const [assignments, setAssignments] = useState<never[]>([]);
  const [submissions, setSubmissions] = useState<never[]>([]);
  const [rubrics, setRubrics] = useState<never[]>([]);
  const [questions, setQuestions] = useState<never[]>([]);
  const [quizzes, setQuizzes] = useState<never[]>([]);
  const [discussions, setDiscussions] = useState<never[]>([]);
  const [calendarEntries, setCalendarEntries] = useState<never[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadSectionData = async () => {
      try {
        if (section === "overview" || section === "progress" || section === "analytics" || section === "reports") {
          const res = await fetch("/api/v1/school/lms/overview");
          const json = await res.json();
          if (active && json?.data?.overview) setOverview(json.data.overview);
        } else if (section === "classrooms") {
          const res = await fetch("/api/v1/school/lms/classrooms");
          const json = await res.json();
          if (active && json?.data?.classrooms) setClassrooms(json.data.classrooms);
        } else if (section === "courses") {
          const res = await fetch("/api/v1/school/lms/courses");
          const json = await res.json();
          if (active && json?.data?.courses) setCourses(json.data.courses);
        } else if (section === "syllabus") {
          const res = await fetch("/api/v1/school/lms/syllabus");
          const json = await res.json();
          if (active && json?.data?.syllabuses) setSyllabuses(json.data.syllabuses);
        } else if (section === "materials") {
          const res = await fetch("/api/v1/school/lms/materials");
          const json = await res.json();
          if (active && json?.data?.materials) setMaterials(json.data.materials);
        } else if (section === "lesson-plans") {
          const res = await fetch("/api/v1/school/lms/lesson-plans");
          const json = await res.json();
          if (active && json?.data?.lessonPlans) setLessonPlans(json.data.lessonPlans);
        } else if (section === "homework" || section === "assignments") {
          const res = await fetch("/api/v1/school/lms/assignments");
          const json = await res.json();
          if (active && json?.data?.assignments) setAssignments(json.data.assignments);
        } else if (section === "submissions" || section === "grading") {
          const [subRes, rubRes] = await Promise.all([
            fetch("/api/v1/school/lms/submissions"),
            fetch("/api/v1/school/lms/rubrics"),
          ]);
          const subJson = await subRes.json();
          const rubJson = await rubRes.json();
          if (active && subJson?.data?.submissions) setSubmissions(subJson.data.submissions);
          if (active && rubJson?.data?.rubrics) setRubrics(rubJson.data.rubrics);
        } else if (section === "question-bank") {
          const res = await fetch("/api/v1/school/lms/question-bank");
          const json = await res.json();
          if (active && json?.data?.questions) setQuestions(json.data.questions);
        } else if (section === "quizzes" || section === "quiz-results") {
          const res = await fetch("/api/v1/school/lms/quizzes");
          const json = await res.json();
          if (active && json?.data?.quizzes) setQuizzes(json.data.quizzes);
        } else if (section === "discussions") {
          const res = await fetch("/api/v1/school/lms/discussions");
          const json = await res.json();
          if (active && json?.data?.discussions) setDiscussions(json.data.discussions);
        } else if (section === "calendar") {
          const res = await fetch("/api/v1/school/lms/calendar");
          const json = await res.json();
          if (active && json?.data?.calendarEntries) setCalendarEntries(json.data.calendarEntries);
        }
      } catch {
        if (active) setErrorMessage("Sign in to an authorized school session to load live LMS data.");
      }
    };
    void loadSectionData();
    return () => {
      active = false;
    };
  }, [section]);

  return (
    <div className="space-y-6 p-6">
      <nav className="flex flex-wrap gap-2 border-b pb-3 text-xs">
        {[
          ["overview", "/portal/lms", "Overview"],
          ["classrooms", "/portal/lms/classrooms", "Classrooms"],
          ["courses", "/portal/lms/courses", "Courses"],
          ["syllabus", "/portal/lms/syllabus", "Syllabus"],
          ["lessons", "/portal/lms/lessons", "Lessons"],
          ["materials", "/portal/lms/materials", "Materials"],
          ["lesson-plans", "/portal/lms/lesson-plans", "Lesson Plans"],
          ["homework", "/portal/lms/homework", "Homework"],
          ["assignments", "/portal/lms/assignments", "Assignments"],
          ["submissions", "/portal/lms/submissions", "Submissions"],
          ["grading", "/portal/lms/grading", "Grading"],
          ["question-bank", "/portal/lms/question-bank", "Question Bank"],
          ["quizzes", "/portal/lms/quizzes", "Quizzes"],
          ["discussions", "/portal/lms/discussions", "Discussions"],
          ["calendar", "/portal/lms/calendar", "Calendar"],
          ["analytics", "/portal/lms/analytics", "Analytics"],
        ].map(([k, href, label]) => (
          <Link
            key={k}
            href={href}
            className={`rounded-md px-2.5 py-1 font-medium ${
              section === k ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>

      {errorMessage && (
        <InlineAlert variant="warning" title="LMS Workspace Notice">
          {errorMessage}
        </InlineAlert>
      )}

      {(section === "overview" || section === "progress" || section === "analytics") && (
        <>
          <LMSDashboard overview={overview} />
          <LMSReportFilters />
        </>
      )}
      {section === "reports" && <LMSReportFilters />}
      {section === "classrooms" && <DigitalClassroom classrooms={classrooms} />}
      {section === "courses" && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((c: { id: string; code: string; title: string; status: string }) => (
            <CourseCard key={c.id} course={c} />
          ))}
        </div>
      )}
      {section === "syllabus" && <SyllabusTree syllabuses={syllabuses} />}
      {section === "lessons" && <LessonBuilder />}
      {section === "materials" && <LearningMaterialLibrary materials={materials} />}
      {section === "lesson-plans" && <LessonPlanEditor plans={lessonPlans} />}
      {section === "homework" && (
        <div className="space-y-4">
          <HomeworkEditor />
          <AssignmentWizard assignments={assignments} />
        </div>
      )}
      {section === "assignments" && (
        <div className="space-y-4">
          <AssignmentWizard assignments={assignments} />
          <AssignmentSubmissionForm assignmentTitle="Selected Student Assignment" />
        </div>
      )}
      {(section === "submissions" || section === "grading") && (
        <div className="space-y-6">
          <SubmissionReviewTable submissions={submissions} />
          <GradingRubricEditor rubrics={rubrics} />
        </div>
      )}
      {section === "question-bank" && <QuestionBankTable questions={questions} />}
      {(section === "quizzes" || section === "quiz-results") && <QuizBuilder quizzes={quizzes} />}
      {section === "discussions" && <LearningDiscussion threads={discussions} />}
      {section === "calendar" && (
        <Card>
          <CardHeader>
            <CardTitle>Private Learning Calendar</CardTitle>
          </CardHeader>
          <CardContent>
            <LearningCalendar entries={calendarEntries} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
