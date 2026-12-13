"use client";

import { Search } from "lucide-react";
import type { RefObject } from "react";
import { websiteComponentRegistry } from "../../registry/component-registry";
import { useWebsiteEditorStore } from "../store/editor-context";
import { ComponentLibraryCard } from "./ComponentLibraryCard";

const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "hero", label: "Heroes" },
  { id: "about", label: "About" },
  { id: "academics", label: "Academics" },
  { id: "facilities", label: "Facilities" },
  { id: "gallery", label: "Galleries" },
  { id: "testimonials", label: "Testimonials" },
  { id: "admissions", label: "Admissions" },
  { id: "contact", label: "Contact" },
  { id: "statistics", label: "Statistics" },
  { id: "announcements", label: "Announcements" },
  { id: "additional", label: "Additional" },
];

export function ComponentLibrary({
  searchInputRef,
}: {
  searchInputRef?: RefObject<HTMLInputElement | null>;
}) {
  const query = useWebsiteEditorStore((s) => s.componentSearchQuery);
  const setQuery = useWebsiteEditorStore((s) => s.setComponentSearchQuery);
  const category = useWebsiteEditorStore((s) => s.componentCategoryFilter);
  const setCategory = useWebsiteEditorStore((s) => s.setComponentCategoryFilter);
  const recentKeys = useWebsiteEditorStore((s) => s.recentComponentKeys);
  const favoriteKeys = useWebsiteEditorStore((s) => s.favoriteComponentKeys);
  const toggleFavorite = useWebsiteEditorStore((s) => s.toggleFavoriteComponent);
  const allowPremium = useWebsiteEditorStore((s) => s.entitlements.allowPremiumComponents);
  const insertComponent = useWebsiteEditorStore((s) => s.insertComponent);

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = websiteComponentRegistry.filter((def) => {
    if (def.lifecycleStatus === "DRAFT" || def.lifecycleStatus === "ARCHIVED" || def.lifecycleStatus === "DEPRECATED") {
      return false;
    }
    const matchesCat = category === "all" || def.category === category;
    const matchesQuery =
      !normalizedQuery ||
      def.displayName.toLowerCase().includes(normalizedQuery) ||
      def.description.toLowerCase().includes(normalizedQuery) ||
      def.category.toLowerCase().includes(normalizedQuery) ||
      def.key.toLowerCase().includes(normalizedQuery) ||
      (def.tags ?? []).some((t) => t.toLowerCase().includes(normalizedQuery)) ||
      (def.supportedWebsiteTypes ?? []).some((s) => s.toLowerCase().includes(normalizedQuery));
    return matchesCat && matchesQuery;
  });

  const favorites = filtered.filter((d) => favoriteKeys.includes(d.key));
  const recents = !normalizedQuery && category === "all"
    ? recentKeys
        .map((k) => filtered.find((d) => d.key === k))
        .filter((item): item is NonNullable<typeof item> => Boolean(item))
    : [];

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ position: "relative" }}>
        <Search
          size={13}
          style={{ position: "absolute", left: 8, top: 9, color: "var(--wb-muted)" }}
          aria-hidden="true"
        />
        <input
          ref={searchInputRef}
          type="search"
          className="wb-input"
          style={{ paddingLeft: 28 }}
          placeholder="Search 25 components (Ctrl/Cmd+K)..."
          aria-label="Search components"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          data-testid="component-search-input"
        />
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }} role="tablist" aria-label="Component category filter">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={category === cat.id}
            className={`wb-tab-pill ${category === cat.id ? "active" : ""}`}
            onClick={() => setCategory(cat.id)}
            data-testid={`category-tab-${cat.id}`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {favorites.length > 0 ? (
        <div style={{ display: "grid", gap: 6 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--wb-muted)", textTransform: "uppercase" }}>
            Favorites
          </div>
          {favorites.map((def) => (
            <ComponentLibraryCard
              key={`fav-${def.key}`}
              definition={def}
              lockedByPlan={Boolean(def.isPremium && !allowPremium)}
              isFavorite={true}
              onToggleFavorite={toggleFavorite}
              onInsert={(k) => insertComponent(k)}
            />
          ))}
        </div>
      ) : null}

      {recents.length > 0 ? (
        <div style={{ display: "grid", gap: 6 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--wb-muted)", textTransform: "uppercase" }}>
            Recently Used
          </div>
          {recents.map((def) => (
            <ComponentLibraryCard
              key={`rec-${def.key}`}
              definition={def}
              lockedByPlan={Boolean(def.isPremium && !allowPremium)}
              isFavorite={favoriteKeys.includes(def.key)}
              onToggleFavorite={toggleFavorite}
              onInsert={(k) => insertComponent(k)}
            />
          ))}
        </div>
      ) : null}

      <div style={{ display: "grid", gap: 6 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--wb-muted)", textTransform: "uppercase" }}>
          Approved Components ({filtered.length})
        </div>
        {filtered.length === 0 ? (
          <div className="wb-card" style={{ color: "var(--wb-muted)", textAlign: "center" }}>
            No approved components match your search.
          </div>
        ) : (
          filtered.map((def) => (
            <ComponentLibraryCard
              key={def.key}
              definition={def}
              lockedByPlan={Boolean(def.isPremium && !allowPremium)}
              isFavorite={favoriteKeys.includes(def.key)}
              onToggleFavorite={toggleFavorite}
              onInsert={(k) => insertComponent(k)}
            />
          ))
        )}
      </div>
    </div>
  );
}
