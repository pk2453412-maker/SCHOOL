import "server-only";
import type { Prisma } from "@arclivo/database/client";
import { getLocalClockInTimezone } from "./portal-time";

export interface EffectiveTeacherPeriod {
  id: string;
  baseEntryId: string | null;
  branchId: string;
  kind: "REGULAR" | "CANCELLED" | "SUBSTITUTE" | "REASSIGNED";
  isSubstitute: boolean;
  isRescheduled: boolean;
  overrideType: string | null;
  substituteTeacherName: string | null;
  periodOrder: number;
  periodLabel: string;
  startTime: string;
  endTime: string;
  startMinute: number;
  endMinute: number;
  academicClassId: string;
  className: string;
  sectionId: string | null;
  sectionName: string | null;
  subjectId: string;
  subjectName: string;
  roomCode: string | null;
  roomName: string | null;
  overrideReason: string | null;
  isCurrent: boolean;
}

export interface EffectiveTeacherBreakSlot {
  id: string;
  label: string;
  slotType: string;
  startTime: string;
  endTime: string;
  startMinute: number;
  endMinute: number;
}

export interface EffectiveTeacherFreeSlot {
  id: string;
  label: string;
  startTime: string;
  endTime: string;
  startMinute: number;
  endMinute: number;
}

export interface EffectiveTeacherDayResult {
  dateIso: string;
  weekday: number;
  isHoliday: boolean;
  holidayTitle: string | null;
  isWorkingOverride: boolean;
  workingOverrideTitle: string | null;
  isWeekend: boolean;
  periods: EffectiveTeacherPeriod[];
  activePeriods: EffectiveTeacherPeriod[];
  freePeriods: EffectiveTeacherFreeSlot[];
  breakSlots: EffectiveTeacherBreakSlot[];
}

export async function resolveTeacherScheduleForDates(
  tx: Prisma.TransactionClient,
  params: {
    schoolId: string;
    employeeId: string;
    branchIds: string[] | null;
    authorizedBranchesForHoliday?: string[] | null;
    primaryBranchId?: string | null;
    activeAcademicSessionId: string | null;
    timezone: string;
    dates: readonly string[];
  },
): Promise<{
  clock: ReturnType<typeof getLocalClockInTimezone>;
  days: EffectiveTeacherDayResult[];
}> {
  const sortedDates = [...params.dates].sort();
  const clock = getLocalClockInTimezone(params.timezone);
  if (sortedDates.length === 0) {
    return { clock, days: [] };
  }

  const rangeStart = new Date(`${sortedDates[0]}T00:00:00.000Z`);
  const rangeEnd = new Date(`${sortedDates[sortedDates.length - 1]}T00:00:00.000Z`);
  const branchWhere = params.branchIds ? { branchId: { in: params.branchIds } } : {};
  const holidayBranchList = params.branchIds ?? params.authorizedBranchesForHoliday ?? null;
  const sessionWhere = params.activeAcademicSessionId
    ? { academicSessionId: params.activeAcademicSessionId }
    : {};

  const [
    publishedTimetables,
    substitutePeriods,
    absentSubstitutes,
    holidays,
    workingDays,
    periodSlots,
  ] = await Promise.all([
    tx.timetable.findMany({
      where: {
        schoolId: params.schoolId,
        lifecycleStatus: "PUBLISHED",
        publishedVersionId: { not: null },
        archivedAt: null,
        effectiveFrom: { lte: rangeEnd },
        effectiveTo: { gte: rangeStart },
        ...branchWhere,
        ...sessionWhere,
      },
      orderBy: [{ approvedAt: "desc" }, { updatedAt: "desc" }],
      select: {
        id: true,
        branchId: true,
        shiftId: true,
        publishedVersionId: true,
        effectiveFrom: true,
        effectiveTo: true,
      },
    }),
    tx.substituteTeacherAssignment.findMany({
      where: {
        schoolId: params.schoolId,
        substituteTeacherEmployeeId: params.employeeId,
        substituteDate: { gte: rangeStart, lte: rangeEnd },
        ...branchWhere,
        ...sessionWhere,
        status: { in: ["ASSIGNED", "CONFIRMED"] },
        override: { status: "ACTIVE", overrideType: { not: "CANCELLED" } },
      },
      include: {
        subject: { select: { id: true, name: true, code: true } },
        override: {
          select: {
            overrideType: true,
            newStartTime: true,
            newEndTime: true,
            newStartMinute: true,
            newEndMinute: true,
            newClassroom: { select: { code: true, name: true } },
          },
        },
        baseEntry: {
          include: {
            academicClass: { select: { id: true, name: true, status: true, archivedAt: true } },
            section: { select: { id: true, name: true, status: true } },
            classroom: { select: { code: true, name: true } },
            periodSlot: { select: { periodOrder: true, label: true } },
          },
        },
      },
    }),
    tx.substituteTeacherAssignment.findMany({
      where: {
        schoolId: params.schoolId,
        absentTeacherEmployeeId: params.employeeId,
        substituteDate: { gte: rangeStart, lte: rangeEnd },
        ...branchWhere,
        ...sessionWhere,
        status: { in: ["ASSIGNED", "CONFIRMED"] },
        substituteTeacherEmployeeId: { not: params.employeeId },
        override: { status: "ACTIVE" },
      },
      include: {
        substituteTeacher: { select: { id: true, displayName: true } },
      },
    }),
    tx.academicHoliday.findMany({
      where: {
        schoolId: params.schoolId,
        ...sessionWhere,
        OR: [
          { branchId: null },
          ...(holidayBranchList && holidayBranchList.length > 0
            ? [{ branchId: { in: holidayBranchList } }]
            : []),
        ],
        startDate: { lte: rangeEnd },
        endDate: { gte: rangeStart },
      },
      select: {
        title: true,
        branchId: true,
        startDate: true,
        endDate: true,
        isWorkingOverride: true,
      },
    }),
    tx.workingDayConfig.findMany({
      where: {
        schoolId: params.schoolId,
        ...sessionWhere,
        ...branchWhere,
      },
      select: { branchId: true, weekday: true, isWorkingDay: true },
    }),
    tx.periodSlot.findMany({
      where: {
        schoolId: params.schoolId,
        template: {
          ...sessionWhere,
          ...branchWhere,
          isActive: true,
        },
      },
      include: {
        template: { select: { branchId: true, isDefault: true, applicableDays: true } },
      },
      orderBy: [{ template: { isDefault: "desc" } }, { periodOrder: "asc" }],
      take: 80,
    }),
  ]);

  const versionIds = [
    ...new Set(
      publishedTimetables
        .map((t) => t.publishedVersionId)
        .filter((id): id is string => Boolean(id)),
    ),
  ];

  const [entries, overrides] = await Promise.all([
    versionIds.length > 0
      ? tx.timetableEntry.findMany({
          where: {
            schoolId: params.schoolId,
            versionId: { in: versionIds },
            effectiveFrom: { lte: rangeEnd },
            effectiveTo: { gte: rangeStart },
            AND: [
              {
                OR: [
                  { primaryTeacherEmployeeId: params.employeeId },
                  { coTeacherEmployeeIds: { array_contains: params.employeeId } },
                ],
              },
              { academicClass: { status: "ACTIVE", archivedAt: null } },
              { OR: [{ sectionId: null }, { section: { status: "ACTIVE" } }] },
            ],
          },
          include: {
            subject: { select: { id: true, name: true, code: true } },
            academicClass: { select: { id: true, name: true } },
            section: { select: { id: true, name: true } },
            classroom: { select: { id: true, code: true, name: true } },
            periodSlot: { select: { id: true, label: true, periodOrder: true } },
          },
          orderBy: [{ weekday: "asc" }, { startMinute: "asc" }, { endMinute: "asc" }],
        })
      : Promise.resolve([]),
    versionIds.length > 0
      ? tx.timetableOverride.findMany({
          where: {
            schoolId: params.schoolId,
            versionId: { in: versionIds },
            status: "ACTIVE",
            overrideDate: { gte: rangeStart, lte: rangeEnd },
          },
          include: {
            substituteTeacher: { select: { id: true, displayName: true } },
            newClassroom: { select: { code: true, name: true } },
            baseEntry: {
              include: {
                subject: { select: { id: true, name: true, code: true } },
                academicClass: { select: { id: true, name: true, status: true, archivedAt: true } },
                section: { select: { id: true, name: true, status: true } },
                classroom: { select: { code: true, name: true } },
                periodSlot: { select: { periodOrder: true, label: true } },
              },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  const subClassroomIds = [
    ...new Set(
      substitutePeriods.map((s) => s.classroomId).filter((id): id is string => Boolean(id)),
    ),
  ];
  const subClassrooms =
    subClassroomIds.length > 0
      ? await tx.classroom.findMany({
          where: { schoolId: params.schoolId, id: { in: subClassroomIds } },
          select: { id: true, code: true, name: true },
        })
      : [];
  const subRoomMap = new Map(subClassrooms.map((c) => [c.id, c]));

  const days: EffectiveTeacherDayResult[] = params.dates.map((iso) => {
    const dt = new Date(`${iso}T12:00:00.000Z`);
    const dow = dt.getUTCDay();

    const dayHolidays = holidays.filter(
      (h) =>
        iso >= h.startDate.toISOString().slice(0, 10) &&
        iso <= h.endDate.toISOString().slice(0, 10),
    );

    const holidayInfoFor = (branch: string | null) => {
      const branchSpecific = branch ? dayHolidays.filter((h) => h.branchId === branch) : [];
      if (branchSpecific.length > 0) {
        const work = branchSpecific.find((h) => h.isWorkingOverride);
        if (work) {
          return {
            holidayTitle: null,
            isWorkingOverride: true,
            workingOverrideTitle: work.title,
          };
        }
        return {
          holidayTitle: branchSpecific[0]?.title ?? null,
          isWorkingOverride: false,
          workingOverrideTitle: null,
        };
      }
      const schoolWide = dayHolidays.filter((h) => h.branchId === null);
      if (schoolWide.length > 0) {
        const work = schoolWide.find((h) => h.isWorkingOverride);
        if (work) {
          return {
            holidayTitle: null,
            isWorkingOverride: true,
            workingOverrideTitle: work.title,
          };
        }
        return {
          holidayTitle: schoolWide[0]?.title ?? null,
          isWorkingOverride: false,
          workingOverrideTitle: null,
        };
      }
      return {
        holidayTitle: null,
        isWorkingOverride: false,
        workingOverrideTitle: null,
      };
    };

    const isWorkingDayFor = (branch: string | null) => {
      const info = holidayInfoFor(branch);
      if (info.isWorkingOverride) return true;
      if (info.holidayTitle) return false;
      const cfg = branch
        ? workingDays.find((w) => w.branchId === branch && w.weekday === dow)
        : workingDays.find((w) => w.weekday === dow);
      return cfg ? cfg.isWorkingDay : dow !== 0;
    };

    // Per (branchId, shiftId), keep the highest-priority published version active on `iso`.
    const effectiveTimetables = publishedTimetables.filter(
      (t) =>
        iso >= t.effectiveFrom.toISOString().slice(0, 10) &&
        iso <= t.effectiveTo.toISOString().slice(0, 10),
    );
    const activeVersionByBranchShift = new Map<string, string>();
    for (const t of effectiveTimetables) {
      if (!t.publishedVersionId) continue;
      const key = `${t.branchId}:${t.shiftId ?? "DEFAULT"}`;
      if (!activeVersionByBranchShift.has(key)) {
        activeVersionByBranchShift.set(key, t.publishedVersionId);
      }
    }
    const activeVersionIds = new Set(activeVersionByBranchShift.values());

    const dayOverrides = overrides.filter(
      (o) =>
        o.overrideDate.toISOString().slice(0, 10) === iso && activeVersionIds.has(o.versionId),
    );

    // 1. Substitute periods assigned TO the logged-in teacher on `iso`
    const subPeriods: EffectiveTeacherPeriod[] = substitutePeriods
      .filter(
        (s) =>
          s.substituteDate.toISOString().slice(0, 10) === iso &&
          isWorkingDayFor(s.branchId) &&
          activeVersionIds.has(s.baseEntry.versionId) &&
          s.baseEntry.academicClass.status === "ACTIVE" &&
          s.baseEntry.academicClass.archivedAt === null &&
          (!s.baseEntry.section || s.baseEntry.section.status === "ACTIVE"),
      )
      .map((s) => {
        const explicitRoom = s.classroomId ? subRoomMap.get(s.classroomId) : undefined;
        const startMinute = s.override?.newStartMinute ?? s.startMinute;
        const endMinute = s.override?.newEndMinute ?? s.endMinute;
        return {
          id: `sub:${s.id}`,
          baseEntryId: s.baseEntryId,
          branchId: s.branchId,
          kind: "SUBSTITUTE",
          isSubstitute: true,
          isRescheduled: Boolean(
            s.override?.newStartMinute != null || s.override?.newEndMinute != null,
          ),
          overrideType: s.override?.overrideType ?? "SUBSTITUTE_TEACHER",
          substituteTeacherName: null,
          periodOrder: s.baseEntry.periodSlot?.periodOrder ?? 0,
          periodLabel: s.baseEntry.periodSlot?.label ?? "Substitute",
          startTime: s.override?.newStartTime ?? s.startTime,
          endTime: s.override?.newEndTime ?? s.endTime,
          startMinute,
          endMinute,
          academicClassId: s.baseEntry.academicClassId,
          className: s.baseEntry.academicClass.name,
          sectionId: s.baseEntry.sectionId,
          sectionName: s.baseEntry.section?.name ?? null,
          subjectId: s.subjectId,
          subjectName: s.subject.name,
          roomCode:
            explicitRoom?.code ??
            s.override?.newClassroom?.code ??
            s.baseEntry.classroom?.code ??
            null,
          roomName:
            explicitRoom?.name ??
            s.override?.newClassroom?.name ??
            s.baseEntry.classroom?.name ??
            null,
          overrideReason: s.unavailabilityReason,
          isCurrent:
            iso === clock.dateIso &&
            clock.minutesOfDay >= startMinute &&
            clock.minutesOfDay < endMinute,
        };
      });

    // Also include active TimetableOverride directly naming this teacher as substituteTeacherEmployeeId
    const subBaseIds = new Set(subPeriods.map((s) => s.baseEntryId).filter(Boolean));
    for (const ov of dayOverrides) {
      if (
        ov.substituteTeacherEmployeeId === params.employeeId &&
        ov.overrideType !== "CANCELLED" &&
        !subBaseIds.has(ov.baseEntryId) &&
        isWorkingDayFor(ov.branchId) &&
        ov.baseEntry.academicClass.status === "ACTIVE" &&
        ov.baseEntry.academicClass.archivedAt === null &&
        (!ov.baseEntry.section || ov.baseEntry.section.status === "ACTIVE")
      ) {
        const startMinute = ov.newStartMinute ?? ov.baseEntry.startMinute;
        const endMinute = ov.newEndMinute ?? ov.baseEntry.endMinute;
        subPeriods.push({
          id: `sub-ov:${ov.id}`,
          baseEntryId: ov.baseEntryId,
          branchId: ov.branchId,
          kind: "SUBSTITUTE",
          isSubstitute: true,
          isRescheduled: Boolean(ov.newStartMinute != null || ov.newEndMinute != null),
          overrideType: ov.overrideType,
          substituteTeacherName: null,
          periodOrder: ov.baseEntry.periodSlot?.periodOrder ?? 0,
          periodLabel: ov.baseEntry.periodSlot?.label ?? "Substitute",
          startTime: ov.newStartTime ?? ov.baseEntry.startTime,
          endTime: ov.newEndTime ?? ov.baseEntry.endTime,
          startMinute,
          endMinute,
          academicClassId: ov.baseEntry.academicClassId,
          className: ov.baseEntry.academicClass.name,
          sectionId: ov.baseEntry.sectionId,
          sectionName: ov.baseEntry.section?.name ?? null,
          subjectId: ov.baseEntry.subjectId,
          subjectName: ov.baseEntry.subject.name,
          roomCode: ov.newClassroom?.code ?? ov.baseEntry.classroom?.code ?? null,
          roomName: ov.newClassroom?.name ?? ov.baseEntry.classroom?.name ?? null,
          overrideReason: ov.reason,
          isCurrent:
            iso === clock.dateIso &&
            clock.minutesOfDay >= startMinute &&
            clock.minutesOfDay < endMinute,
        });
        subBaseIds.add(ov.baseEntryId);
      }
    }

    // 2. Teacher's regular / co-teacher periods on `iso`
    const absentForDay = absentSubstitutes.filter(
      (a) => a.substituteDate.toISOString().slice(0, 10) === iso,
    );

    const regularAndStatusPeriods: EffectiveTeacherPeriod[] = entries
      .filter((e) => {
        if (e.weekday !== dow) return false;
        if (!activeVersionIds.has(e.versionId)) return false;
        if (
          iso < e.effectiveFrom.toISOString().slice(0, 10) ||
          iso > e.effectiveTo.toISOString().slice(0, 10)
        ) {
          return false;
        }
        if (!isWorkingDayFor(e.branchId)) return false;
        if (subBaseIds.has(e.id)) return false;
        return true;
      })
      .map((e) => {
        const ov = dayOverrides.find((o) => o.baseEntryId === e.id);
        const absentRec = absentForDay.find((a) => a.baseEntryId === e.id);
        const isReassigned =
          Boolean(absentRec) ||
          Boolean(
            ov?.substituteTeacherEmployeeId && ov.substituteTeacherEmployeeId !== params.employeeId,
          );
        const isCancelled = ov?.overrideType === "CANCELLED";
        const isRescheduled =
          !isCancelled &&
          !isReassigned &&
          Boolean(
            ov &&
              (ov.newStartMinute != null ||
                ov.newEndMinute != null ||
                ov.newClassroomId != null ||
                ov.overrideType.toUpperCase().includes("RESCHEDUL")),
          );

        const startMinute = ov?.newStartMinute ?? e.startMinute;
        const endMinute = ov?.newEndMinute ?? e.endMinute;
        const kind: EffectiveTeacherPeriod["kind"] = isCancelled
          ? "CANCELLED"
          : isReassigned
            ? "REASSIGNED"
            : "REGULAR";

        return {
          id: e.id,
          baseEntryId: e.id,
          branchId: e.branchId,
          kind,
          isSubstitute: false,
          isRescheduled,
          overrideType: ov?.overrideType ?? null,
          substituteTeacherName:
            ov?.substituteTeacher?.displayName ??
            absentRec?.substituteTeacher?.displayName ??
            null,
          periodOrder: e.periodSlot?.periodOrder ?? 0,
          periodLabel: e.periodSlot?.label ?? "Period",
          startTime: ov?.newStartTime ?? e.startTime,
          endTime: ov?.newEndTime ?? e.endTime,
          startMinute,
          endMinute,
          academicClassId: e.academicClassId,
          className: e.academicClass.name,
          sectionId: e.sectionId,
          sectionName: e.section?.name ?? null,
          subjectId: e.subjectId,
          subjectName: e.subject.name,
          roomCode: ov?.newClassroom?.code ?? e.classroom?.code ?? null,
          roomName: ov?.newClassroom?.name ?? e.classroom?.name ?? null,
          overrideReason:
            ov?.reason ??
            (absentRec?.unavailabilityReason ||
              (isReassigned && absentRec?.substituteTeacher?.displayName
                ? `Covered by ${absentRec.substituteTeacher.displayName}`
                : null)),
          isCurrent:
            kind === "REGULAR" &&
            iso === clock.dateIso &&
            clock.minutesOfDay >= startMinute &&
            clock.minutesOfDay < endMinute,
        };
      });

    // Deduplicate identical active periods (defensive guard against overlapping versions/slots)
    const allCombined = [...regularAndStatusPeriods, ...subPeriods].sort(
      (a, b) =>
        a.startMinute - b.startMinute ||
        a.endMinute - b.endMinute ||
        Number(a.isSubstitute) - Number(b.isSubstitute) ||
        a.id.localeCompare(b.id),
    );
    const dedupedPeriods: EffectiveTeacherPeriod[] = [];
    const seenSignatures = new Set<string>();
    for (const period of allCombined) {
      const sig = `${period.branchId}:${period.academicClassId}:${period.sectionId ?? "ALL"}:${period.subjectId}:${period.startMinute}:${period.endMinute}:${period.kind}`;
      if (seenSignatures.has(sig)) continue;
      seenSignatures.add(sig);
      dedupedPeriods.push(period);
    }

    const activePeriods = dedupedPeriods.filter(
      (p) => p.kind === "REGULAR" || p.kind === "SUBSTITUTE",
    );

    const effectiveBranchForDay =
      params.primaryBranchId ??
      (params.branchIds?.length === 1 ? params.branchIds[0] : null) ??
      (params.authorizedBranchesForHoliday?.length === 1
        ? params.authorizedBranchesForHoliday[0]
        : null);
    const dayHolidayInfo = holidayInfoFor(effectiveBranchForDay);
    const dayIsWorking = isWorkingDayFor(effectiveBranchForDay);
    const isHoliday = Boolean(dayHolidayInfo.holidayTitle) && activePeriods.length === 0;
    const isWeekend =
      !isHoliday &&
      !dayHolidayInfo.isWorkingOverride &&
      activePeriods.length === 0 &&
      !dayIsWorking;

    // Resolve Free Periods & Break Slots for the active branch template(s)
    const relevantBranches = new Set<string>(
      [
        effectiveBranchForDay,
        ...dedupedPeriods.map((p) => p.branchId),
        ...effectiveTimetables.map((t) => t.branchId),
      ].filter((b): b is string => Boolean(b)),
    );
    const branchSlots = periodSlots.filter(
      (slot) =>
        relevantBranches.size === 0 || relevantBranches.has(slot.template.branchId),
    );

    const breakMap = new Map<string, EffectiveTeacherBreakSlot>();
    const teachingTemplateSlots = new Map<number, (typeof branchSlots)[number]>();
    for (const slot of branchSlots) {
      if (slot.slotType === "TEACHING" && slot.isSchedulableTeaching) {
        if (!teachingTemplateSlots.has(slot.periodOrder)) {
          teachingTemplateSlots.set(slot.periodOrder, slot);
        }
      } else {
        const bKey = `${slot.startMinute}-${slot.endMinute}-${slot.label}`;
        if (!breakMap.has(bKey)) {
          breakMap.set(bKey, {
            id: `break:${slot.id}:${iso}`,
            label: slot.label,
            slotType: slot.slotType,
            startTime: slot.startTime,
            endTime: slot.endTime,
            startMinute: slot.startMinute,
            endMinute: slot.endMinute,
          });
        }
      }
    }

    const occupiedIntervals = dedupedPeriods
      .filter((p) => p.kind !== "CANCELLED" && p.kind !== "REASSIGNED")
      .map((p) => ({ start: p.startMinute, end: p.endMinute }));

    const freePeriods: EffectiveTeacherFreeSlot[] = !dayIsWorking
      ? []
      : [...teachingTemplateSlots.values()]
          .sort((a, b) => a.periodOrder - b.periodOrder || a.startMinute - b.startMinute)
          .filter(
            (slot) =>
              !occupiedIntervals.some(
                (b) => Math.max(b.start, slot.startMinute) < Math.min(b.end, slot.endMinute),
              ),
          )
          .map((slot) => ({
            id: `free:${slot.id}:${iso}`,
            label: slot.label,
            startTime: slot.startTime,
            endTime: slot.endTime,
            startMinute: slot.startMinute,
            endMinute: slot.endMinute,
          }));

    return {
      dateIso: iso,
      weekday: dow,
      isHoliday,
      holidayTitle: dayHolidayInfo.holidayTitle,
      isWorkingOverride: dayHolidayInfo.isWorkingOverride,
      workingOverrideTitle: dayHolidayInfo.workingOverrideTitle,
      isWeekend,
      periods: dedupedPeriods,
      activePeriods,
      freePeriods,
      breakSlots: !dayIsWorking
        ? []
        : [...breakMap.values()].sort((a, b) => a.startMinute - b.startMinute),
    };
  });

  return { clock, days };
}
