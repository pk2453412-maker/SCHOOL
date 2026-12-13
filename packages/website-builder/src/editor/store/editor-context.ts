import { createContext, useContext } from "react";
import { useStore } from "zustand";
import type { WebsiteEditorStoreApi } from "./editor-store";
import type { WebsiteEditorStoreState } from "./editor-types";

export const WebsiteEditorStoreContext = createContext<WebsiteEditorStoreApi | null>(null);

export function useWebsiteEditorStore<T>(
  selector: (state: WebsiteEditorStoreState) => T,
): T {
  const store = useContext(WebsiteEditorStoreContext);
  if (!store) {
    throw new Error("useWebsiteEditorStore must be used inside WebsiteEditorStoreContext.Provider");
  }
  return useStore(store, selector);
}

export function useWebsiteEditorStoreApi(): WebsiteEditorStoreApi {
  const store = useContext(WebsiteEditorStoreContext);
  if (!store) {
    throw new Error("useWebsiteEditorStoreApi must be used inside WebsiteEditorStoreContext.Provider");
  }
  return store;
}
