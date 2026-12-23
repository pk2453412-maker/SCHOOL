"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Archive, FolderTree, Pencil, Plus, RotateCcw } from "lucide-react";
import { libraryFetch } from "../LibraryClientApi";
import {
  LibraryEmptyState,
  LibraryErrorState,
  LibraryPageHeader,
  LibrarySection,
  LibrarySkeleton,
  LibraryStatusIndicator,
  useLibraryT,
} from "../LibrarianPrimitives";

type Category = {
  id: string;
  parentId: string | null;
  name: string;
  code: string;
  isActive: boolean;
};

export function LibraryCategoriesView() {
  const { t } = useLibraryT();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Category | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await libraryFetch<{ categories: Category[] }>("/api/v1/school/library/categories");
      setCategories(data.categories);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load categories.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const nameById = new Map(categories.map((c) => [c.id, c.name]));
  const filtered = categories.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q);
  });

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await libraryFetch("/api/v1/school/library/categories", {
        method: "POST",
        body: {
          name: String(fd.get("name") ?? "").trim(),
          code: String(fd.get("code") ?? "").trim().toUpperCase(),
          parentId: String(fd.get("parentId") ?? "").trim() || null,
        },
      });
      form.reset();
      setNotice("Category created.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create category.");
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return;
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await libraryFetch(`/api/v1/school/library/categories/${editing.id}`, {
        method: "PATCH",
        body: {
          name: String(fd.get("name") ?? "").trim(),
          code: String(fd.get("code") ?? "").trim().toUpperCase(),
          parentId: String(fd.get("parentId") ?? "").trim() || null,
        },
      });
      setEditing(null);
      setNotice("Category updated.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update category.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleArchive(cat: Category) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await libraryFetch(`/api/v1/school/library/categories/${cat.id}`, {
        method: "PATCH",
        body: { isActive: !cat.isActive },
      });
      setNotice(cat.isActive ? `${cat.name} archived.` : `${cat.name} restored.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update category status.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <LibraryPageHeader
        eyebrow={t("Catalog & Inventory")}
        title={t("Categories")}
        subtitle="Organize subjects and classifications in a parent–child hierarchy. Archiving preserves existing catalog links."
        action={
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Refresh
          </button>
        }
      />

      {error ? <LibraryErrorState message={error} onRetry={() => void load()} /> : null}
      {notice ? (
        <div role="status" className="rounded-md border border-[var(--success)]/30 bg-[var(--accent)] px-3.5 py-2.5 text-xs font-medium text-[var(--accent-foreground)]">
          {notice}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <LibrarySection
            title="Classification directory"
            meta={`${categories.length} total categories`}
          >
            <div className="mb-3">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search category name or code…"
                aria-label="Search categories"
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:max-w-xs"
              />
            </div>

            {loading ? (
              <LibrarySkeleton rows={5} />
            ) : filtered.length === 0 ? (
              <LibraryEmptyState
                title="No categories found"
                description="Create categories such as Science, Literature, Mathematics, or Reference Books."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-left text-xs">
                  <thead className="border-b border-border text-[11px] font-medium text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3">Name</th>
                      <th className="py-2 pr-3">Code</th>
                      <th className="py-2 pr-3">Parent</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filtered.map((cat) => (
                      <tr key={cat.id} className="hover:bg-[var(--library-surface-subtle)]">
                        <td className="py-2.5 pr-3 font-medium text-foreground">
                          <span className="inline-flex items-center gap-1.5">
                            <FolderTree className="size-3.5 text-primary" aria-hidden="true" />
                            {cat.name}
                          </span>
                        </td>
                        <td className="tabular-nums py-2.5 pr-3 font-mono text-[11px] text-muted-foreground">{cat.code}</td>
                        <td className="py-2.5 pr-3 text-muted-foreground">{cat.parentId ? nameById.get(cat.parentId) ?? "—" : "Root"}</td>
                        <td className="py-2.5 pr-3">
                          <LibraryStatusIndicator label={cat.isActive ? "Active" : "Archived"} tone={cat.isActive ? "success" : "neutral"} />
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditing(cat)}
                              className="inline-flex h-7 items-center gap-1 rounded border border-border bg-background px-2 text-[11px] font-medium text-foreground hover:bg-muted"
                            >
                              <Pencil className="size-3" aria-hidden="true" />
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void toggleArchive(cat)}
                              className="inline-flex h-7 items-center gap-1 rounded border border-border bg-background px-2 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
                            >
                              <Archive className="size-3" aria-hidden="true" />
                              {cat.isActive ? "Archive" : "Restore"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </LibrarySection>
        </div>

        <div className="min-w-0 lg:col-span-4">
          <LibrarySection title={editing ? `Edit ${editing.name}` : "Add category"}>
            <form
              key={editing?.id ?? "new"}
              onSubmit={(e) => void (editing ? handleUpdate(e) : handleCreate(e))}
              className="space-y-3"
            >
              <label className="grid gap-1 text-xs font-medium text-foreground">
                Category name
                <input
                  name="name"
                  required
                  minLength={2}
                  defaultValue={editing?.name ?? ""}
                  placeholder="e.g. Science"
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs font-normal"
                />
              </label>
              <label className="grid gap-1 text-xs font-medium text-foreground">
                Code
                <input
                  name="code"
                  required
                  minLength={2}
                  defaultValue={editing?.code ?? ""}
                  placeholder="e.g. SCI"
                  className="h-9 rounded-md border border-input bg-background px-3 font-mono text-xs font-normal uppercase"
                />
              </label>
              <label className="grid gap-1 text-xs font-medium text-foreground">
                Parent category (optional)
                <select
                  name="parentId"
                  defaultValue={editing?.parentId ?? ""}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs font-normal"
                >
                  <option value="">None (top-level)</option>
                  {categories
                    .filter((c) => c.id !== editing?.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                </select>
              </label>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  {editing ? "Save changes" : "Create category"}
                </button>
                {editing ? (
                  <button
                    type="button"
                    onClick={() => setEditing(null)}
                    className="inline-flex min-h-9 items-center rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    Cancel
                  </button>
                ) : null}
              </div>
            </form>
          </LibrarySection>
        </div>
      </div>
    </div>
  );
}
