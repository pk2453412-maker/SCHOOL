import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { assertRelativeApiPath } from "@/api/session-client";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { useAuthStore } from "@/stores/auth.store";
import type { LocalHomeworkDraft, PersonalPlannerTask } from "./student-types";

const DRAFT_PREFIX = "arclivo.student.draft.v1:";
const PLANNER_PREFIX = "arclivo.student.planner.v1:";
const memoryFallback = new Map<string, string>();

async function safeGetItem(key: string): Promise<string | null> {
  try {
    return (await AsyncStorage.getItem(key)) ?? memoryFallback.get(key) ?? null;
  } catch {
    return memoryFallback.get(key) ?? null;
  }
}

async function safeSetItem(key: string, val: string): Promise<void> {
  memoryFallback.set(key, val);
  try {
    await AsyncStorage.setItem(key, val);
  } catch {
    // Non-native test fallback active
  }
}

async function safeRemoveItem(key: string): Promise<void> {
  memoryFallback.delete(key);
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    // Non-native test fallback active
  }
}

export function homeworkDraftKey(schoolId: string, userId: string, assignmentId: string) {
  return `${DRAFT_PREFIX}${schoolId}:${userId}:${assignmentId}`;
}

export async function readLocalHomeworkDraft(params: {
  schoolId: string;
  userId: string;
  assignmentId: string;
}): Promise<LocalHomeworkDraft | null> {
  const raw = await safeGetItem(homeworkDraftKey(params.schoolId, params.userId, params.assignmentId));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as LocalHomeworkDraft;
    if (parsed.schoolId !== params.schoolId || parsed.userId !== params.userId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function saveLocalHomeworkDraft(draft: LocalHomeworkDraft): Promise<void> {
  await safeSetItem(
    homeworkDraftKey(draft.schoolId, draft.userId, draft.assignmentId),
    JSON.stringify(draft),
  );
}

export async function clearLocalHomeworkDraft(params: {
  schoolId: string;
  userId: string;
  assignmentId: string;
}): Promise<void> {
  await safeRemoveItem(homeworkDraftKey(params.schoolId, params.userId, params.assignmentId));
}

export async function readPersonalPlannerTasks(schoolId: string, userId: string): Promise<PersonalPlannerTask[]> {
  const raw = await safeGetItem(`${PLANNER_PREFIX}${schoolId}:${userId}`);
  if (!raw) return [];
  try {
    const list = JSON.parse(raw) as PersonalPlannerTask[];
    return Array.isArray(list)
      ? list.filter((t) => t.schoolId === schoolId && t.userId === userId)
      : [];
  } catch {
    return [];
  }
}

export async function savePersonalPlannerTasks(
  schoolId: string,
  userId: string,
  tasks: PersonalPlannerTask[],
): Promise<void> {
  await safeSetItem(`${PLANNER_PREFIX}${schoolId}:${userId}`, JSON.stringify(tasks));
}

export async function clearStudentLocalWorkspaceData(): Promise<void> {
  for (const k of [...memoryFallback.keys()]) {
    if (k.startsWith(DRAFT_PREFIX) || k.startsWith(PLANNER_PREFIX)) {
      memoryFallback.delete(k);
    }
  }
  try {
    const keys = await AsyncStorage.getAllKeys();
    const target = keys.filter((k) => k.startsWith(DRAFT_PREFIX) || k.startsWith(PLANNER_PREFIX));
    if (target.length > 0) {
      await Promise.all(target.map((k) => AsyncStorage.removeItem(k)));
    }
  } catch {
    // Ignore in environments without multiRemove
  }
}

/**
 * Resolves a protected binary image asset using Authorization header without
 * embedding bearer credentials into URL query parameters.
 */
export function useAuthorizedBinaryUri(relativePath: string | null | undefined, enabled = true): string | null {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [dataUri, setDataUri] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !relativePath || !accessToken) {
      setDataUri(null);
      return;
    }
    let active = true;
    const controller = new AbortController();

    async function load() {
      try {
        assertRelativeApiPath(relativePath!);
        const { apiBaseUrl } = getMobilePublicEnvironment();
        const res = await fetch(`${apiBaseUrl}${relativePath}`, {
          headers: { authorization: `Bearer ${accessToken}` },
          signal: controller.signal,
        });
        if (!res.ok) return;
        const blob = await res.blob();
        if (!active) return;
        if (typeof FileReader !== "undefined") {
          const reader = new FileReader();
          reader.onloadend = () => {
            if (active && typeof reader.result === "string") {
              setDataUri(reader.result);
            }
          };
          reader.readAsDataURL(blob);
        }
      } catch {
        // Fallback to initials cleanly
      }
    }

    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [relativePath, enabled, accessToken]);

  return dataUri;
}
