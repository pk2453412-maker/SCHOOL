"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { ParentLinkedChild, ParentShellContext } from "./parent-portal-config";

const STORAGE_KEY_PREFIX = "arclivo.parent.activeChildId";

interface ParentContextValue {
  parentContext: ParentShellContext | null;
  childrenList: ParentLinkedChild[];
  activeChild: ParentLinkedChild | null;
  activeChildId: string | null;
  setActiveChildId: (studentId: string) => void;
}

const ParentContext = createContext<ParentContextValue | null>(null);

export function ParentContextProvider({
  schoolId,
  initialContext,
  children,
}: {
  schoolId: string;
  initialContext: ParentShellContext | null;
  children?: ReactNode;
}) {
  const queryClient = useQueryClient();
  const childrenList = useMemo(() => initialContext?.children ?? [], [initialContext?.children]);
  const storageKey = `${STORAGE_KEY_PREFIX}:${schoolId}`;

  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Restore saved child ONLY if strictly present in the verified authorized children list.
  useEffect(() => {
    if (childrenList.length === 0) {
      void Promise.resolve().then(() => setSelectedId(null));
      return;
    }
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved && childrenList.some((c) => c.id === saved)) {
        void Promise.resolve().then(() => setSelectedId(saved));
        return;
      }
    } catch {
      // ignore storage errors
    }
    void Promise.resolve().then(() =>
      setSelectedId((previous) =>
        childrenList.some((child) => child.id === previous)
          ? previous
          : (childrenList[0]?.id ?? null),
      ),
    );
  }, [childrenList, storageKey]);

  const setActiveChildId = useCallback(
    (studentId: string) => {
      if (!childrenList.some((c) => c.id === studentId)) return;
      if (studentId === selectedId) return;
      // Clear cached child-scoped queries immediately so stale data never flashes.
      queryClient.removeQueries({
        predicate: (q) => String(q.queryKey[0] ?? "").startsWith("parent"),
      });
      setSelectedId(studentId);
      try {
        window.localStorage.setItem(storageKey, studentId);
      } catch {
        // ignore storage errors
      }
    },
    [childrenList, queryClient, selectedId, storageKey],
  );

  const activeChild = useMemo(() => {
    if (childrenList.length === 0) return null;
    return childrenList.find((c) => c.id === selectedId) ?? childrenList[0] ?? null;
  }, [childrenList, selectedId]);

  const value = useMemo<ParentContextValue>(
    () => ({
      parentContext: initialContext,
      childrenList,
      activeChild,
      activeChildId: activeChild?.id ?? null,
      setActiveChildId,
    }),
    [initialContext, childrenList, activeChild, setActiveChildId],
  );

  if (childrenList.length > 1 && selectedId === null) {
    return <div className="parent-theme bg-background min-h-32" aria-busy="true" />;
  }

  return <ParentContext.Provider value={value}>{children}</ParentContext.Provider>;
}

export function useParentContext() {
  const ctx = useContext(ParentContext);
  if (!ctx) {
    throw new Error("useParentContext must be used inside ParentContextProvider.");
  }
  return ctx;
}
