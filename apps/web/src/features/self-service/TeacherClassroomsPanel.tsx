"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import { portalApi } from "@arclivo/api-client";

type Classroom = {
  id: string;
  branchId: string;
  academicSessionId: string;
  academicClassId: string;
  classSectionId: string | null;
  subjectId?: string;
  title: string;
  subject?: { name: string } | null;
  academicClass?: { name: string } | null;
  classSection?: { name: string } | null;
};

type AttendanceStatus =
  | "NOT_MARKED"
  | "PRESENT"
  | "ABSENT"
  | "LATE"
  | "HALF_DAY"
  | "APPROVED_LEAVE"
  | "EXCUSED_ABSENCE"
  | "NOT_REQUIRED";

type AttendanceEntry = {
  studentId: string;
  studentEnrollmentId: string;
  studentName: string;
  rollNumber: string | null;
  status: AttendanceStatus;
  lateMinutes: number;
  remarks: string | null;
  hasApprovedLeave: boolean;
};

type AttendanceRegister = {
  isHoliday: boolean;
  session: { submissionState: string } | null;
  summary: { totalEligible: number; unmarkedCount: number };
  roster: AttendanceEntry[];
};

const editableStatuses: AttendanceStatus[] = [
  "NOT_MARKED",
  "PRESENT",
  "ABSENT",
  "LATE",
  "HALF_DAY",
  "EXCUSED_ABSENCE",
];

export function TeacherClassroomsPanel() {
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedClassroomId, setSelectedClassroomId] = useState<string | null>(null);
  const [attendanceDate, setAttendanceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [register, setRegister] = useState<AttendanceRegister | null>(null);
  const [loadingRegister, setLoadingRegister] = useState(false);
  const [saving, setSaving] = useState(false);
  const [attendanceError, setAttendanceError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadRegister = useCallback(
    (room: Classroom, date: string, signal?: AbortSignal) =>
      portalApi.get<AttendanceRegister>(
        `/api/v1/school/attendance/students?branchId=${encodeURIComponent(room.branchId)}&academicSessionId=${encodeURIComponent(room.academicSessionId)}&academicClassId=${encodeURIComponent(room.academicClassId)}&attendanceDate=${encodeURIComponent(date)}${room.classSectionId ? `&sectionId=${encodeURIComponent(room.classSectionId)}` : ""}`,
        { signal },
      ),
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    const sp =
      typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    const reqClassId = sp?.get("classId") ?? "";
    const reqSectionId = sp?.get("sectionId") ?? "";
    const reqSubjectId = sp?.get("subjectId") ?? "";
    const reqDate = sp?.get("date") ?? "";
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted && /^\d{4}-\d{2}-\d{2}$/.test(reqDate)) {
        setAttendanceDate(reqDate);
      }
    });

    void portalApi
      .get<{ classrooms: Classroom[] }>("/api/v1/school/lms/classrooms", {
        signal: controller.signal,
      })
      .then((payload) => {
        const list = Array.isArray(payload.classrooms) ? payload.classrooms : [];
        setClassrooms(list);
        if (reqClassId) {
          const exact = list.find(
            (room) =>
              room.academicClassId === reqClassId &&
              (!reqSectionId || room.classSectionId === reqSectionId) &&
              (!reqSubjectId || room.subjectId === reqSubjectId),
          );
          const byClassSection =
            exact ??
            list.find(
              (room) =>
                room.academicClassId === reqClassId &&
                (!reqSectionId || room.classSectionId === reqSectionId),
            );
          if (byClassSection) {
            setSelectedClassroomId(byClassSection.id);
          } else {
            setNotice("The requested class or section does not match a digital classroom for this register.");
          }
        }
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(
            cause instanceof Error ? cause.message : "Assigned classrooms could not be loaded.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const selectedClassroom = classrooms.find((room) => room.id === selectedClassroomId) ?? null;

  useEffect(() => {
    if (!selectedClassroom) {
      void Promise.resolve().then(() => setRegister(null));
      return;
    }

    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setLoadingRegister(true);
      setAttendanceError(null);
      setNotice(null);
      setRegister(null);
    });
    void loadRegister(selectedClassroom, attendanceDate, controller.signal)
      .then(setRegister)
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setAttendanceError(
            cause instanceof Error
              ? cause.message
              : "The assigned class register could not be loaded.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingRegister(false);
      });
    return () => controller.abort();
  }, [attendanceDate, loadRegister, selectedClassroom]);

  function updateStatus(studentId: string, status: AttendanceStatus) {
    setRegister((current) =>
      current
        ? {
            ...current,
            roster: current.roster.map((entry) =>
              entry.studentId === studentId
                ? { ...entry, status, lateMinutes: status === "LATE" ? entry.lateMinutes : 0 }
                : entry,
            ),
          }
        : current,
    );
  }

  async function saveAttendance(submitImmediately: boolean) {
    if (!selectedClassroom || !register) return;
    const hasUnmarkedStudents = register.roster.some((entry) => entry.status === "NOT_MARKED");
    if (submitImmediately && hasUnmarkedStudents) {
      setAttendanceError("Mark each eligible student before submitting attendance.");
      return;
    }

    setSaving(true);
    setAttendanceError(null);
    setNotice(null);
    try {
      await portalApi.post("/api/v1/school/attendance/students/bulk", {
        branchId: selectedClassroom.branchId,
        academicSessionId: selectedClassroom.academicSessionId,
        academicClassId: selectedClassroom.academicClassId,
        sectionId: selectedClassroom.classSectionId,
        attendanceDate,
        source: "MANUAL_TEACHER",
        submitImmediately,
        records: register.roster.map((entry) => ({
          studentId: entry.studentId,
          studentEnrollmentId: entry.studentEnrollmentId,
          status: entry.status,
          lateMinutes: entry.lateMinutes,
          ...(entry.remarks ? { remarks: entry.remarks } : {}),
        })),
      });
      setNotice(submitImmediately ? "Attendance was submitted." : "Attendance draft was saved.");
      setRegister(await loadRegister(selectedClassroom, attendanceDate));
    } catch (cause) {
      setAttendanceError(cause instanceof Error ? cause.message : "Attendance could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>My learning classrooms</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p role="status" className="text-muted-foreground text-sm">
            Loading assigned classrooms…
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        ) : null}
        {!loading && !error && classrooms.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No classrooms are assigned for the current session.
          </p>
        ) : null}
        <ul className="divide-border divide-y">
          {classrooms.map((room) => (
            <li key={room.id} className="py-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">{room.title}</p>
                  <p className="text-muted-foreground text-xs">
                    {room.subject?.name ?? "Subject"} · {room.academicClass?.name ?? "Class"}
                    {room.classSection?.name ? `, ${room.classSection.name}` : ""}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-expanded={selectedClassroomId === room.id}
                  onClick={() =>
                    setSelectedClassroomId((current) => (current === room.id ? null : room.id))
                  }
                >
                  {selectedClassroomId === room.id ? "Close attendance" : "Mark attendance"}
                </Button>
              </div>
              {selectedClassroomId === room.id ? (
                <section aria-label={`Attendance for ${room.title}`} className="mt-4 space-y-3">
                  <label className="grid max-w-xs gap-1 text-sm">
                    Attendance date
                    <input
                      type="date"
                      value={attendanceDate}
                      onChange={(event) => setAttendanceDate(event.target.value)}
                      className="border-input bg-background focus-visible:ring-ring min-h-10 rounded-md border px-3 focus-visible:ring-2 focus-visible:outline-none"
                    />
                  </label>
                  {loadingRegister ? (
                    <p role="status" className="text-muted-foreground text-sm">
                      Loading assigned student roster…
                    </p>
                  ) : null}
                  {attendanceError ? (
                    <p role="alert" className="text-destructive text-sm">
                      {attendanceError}
                    </p>
                  ) : null}
                  {notice ? (
                    <p role="status" className="text-sm">
                      {notice}
                    </p>
                  ) : null}
                  {register?.isHoliday ? (
                    <p className="text-muted-foreground text-sm">
                      This date is a school holiday; attendance cannot be submitted.
                    </p>
                  ) : null}
                  {register ? (
                    <>
                      <p className="text-muted-foreground text-sm">
                        {register.summary.totalEligible} students · {register.summary.unmarkedCount}{" "}
                        unmarked
                        {register.session ? ` · ${register.session.submissionState}` : ""}
                      </p>
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[34rem] text-left text-sm">
                          <thead>
                            <tr className="border-b">
                              <th scope="col" className="py-2 pr-3">
                                Student
                              </th>
                              <th scope="col" className="py-2 pr-3">
                                Roll
                              </th>
                              <th scope="col" className="py-2">
                                Status
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {register.roster.map((entry) => (
                              <tr key={entry.studentId} className="border-b last:border-0">
                                <th scope="row" className="py-2 pr-3 font-medium">
                                  {entry.studentName}
                                </th>
                                <td className="py-2 pr-3">{entry.rollNumber ?? "—"}</td>
                                <td className="py-2">
                                  <select
                                    aria-label={`${entry.studentName} attendance`}
                                    value={entry.status}
                                    disabled={
                                      register.isHoliday ||
                                      entry.hasApprovedLeave ||
                                      entry.status === "NOT_REQUIRED" ||
                                      saving
                                    }
                                    onChange={(event) =>
                                      updateStatus(
                                        entry.studentId,
                                        event.target.value as AttendanceStatus,
                                      )
                                    }
                                    className="border-input bg-background focus-visible:ring-ring min-h-10 rounded-md border px-2 focus-visible:ring-2 focus-visible:outline-none"
                                  >
                                    {!editableStatuses.includes(entry.status) ? (
                                      <option value={entry.status}>{entry.status}</option>
                                    ) : null}
                                    {editableStatuses.map((status) => (
                                      <option key={status} value={status}>
                                        {status.replaceAll("_", " ")}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={saving || loadingRegister || register.isHoliday}
                          onClick={() => void saveAttendance(false)}
                        >
                          {saving ? "Saving…" : "Save draft"}
                        </Button>
                        <Button
                          type="button"
                          disabled={
                            saving ||
                            loadingRegister ||
                            register.isHoliday ||
                            register.roster.length === 0 ||
                            register.roster.some((entry) => entry.status === "NOT_MARKED")
                          }
                          onClick={() => void saveAttendance(true)}
                        >
                          {saving ? "Submitting…" : "Submit attendance"}
                        </Button>
                      </div>
                    </>
                  ) : null}
                </section>
              ) : null}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
