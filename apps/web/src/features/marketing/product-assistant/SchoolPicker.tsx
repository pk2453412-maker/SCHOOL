import { useState } from "react";
import type { GuideLanguage } from "./support-topics";
import { schoolCopy as copy, type PublishedSchool, type SchoolSelection } from "./school-guide";

const button =
  "block w-full rounded-xl cursor-pointer border border-(--marketing-border) bg-white px-3 py-2 text-left hover:border-(--marketing-cobalt) [overflow-wrap:anywhere]";
export function SchoolPicker({
  site,
  current,
  language: l,
  onChoose,
  onBack,
}: {
  site?: PublishedSchool;
  current?: SchoolSelection;
  language: GuideLanguage;
  onChoose: (selection?: SchoolSelection) => void;
  onBack: () => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PublishedSchool[]>([]);
  const [candidate, setCandidate] = useState(
    site ?? (current?.school.branches.length ? current.school : undefined),
  );
  const [status, setStatus] = useState<"error" | "noResults" | "waiting" | "limited">();
  const pending = status === "waiting";
  async function search() {
    if (pending || query.trim().length < 2) return;
    setStatus("waiting");
    setResults([]);
    try {
      const q = query
        .trim()
        .replace(/^https?:\/\//i, "")
        .replace(/\/$/, "");
      const result = await fetch("/api/v1/public/school-guide?" + new URLSearchParams({ q }), {
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });
      if (!result.ok) {
        setStatus(
          result.status === 429 ? "limited" : result.status === 400 ? "noResults" : "error",
        );
        return;
      }
      const schools: PublishedSchool[] = await result.json();
      setResults(schools);
      setStatus(schools.length ? undefined : "noResults");
    } catch {
      setStatus("error");
    }
  }
  return (
    <div className="max-h-[min(32rem,68dvh)] min-h-0 space-y-3 overflow-y-auto overscroll-contain bg-(--marketing-ivory) p-4">
      <div className="flex justify-between text-xs font-semibold text-(--marketing-cobalt)">
        <button type="button" className="cursor-pointer" onClick={onBack}>
          ← {copy.back[l]}
        </button>
        {!site && current && (
          <button type="button" className="cursor-pointer" onClick={() => onChoose()}>
            {copy.clear[l]}
          </button>
        )}
      </div>
      {candidate ? (
        <>
          <h3 className="font-semibold">
            {copy.branch[l]} · {candidate.name}
          </h3>
          <p className="text-xs [overflow-wrap:anywhere]">{candidate.hostname}</p>
          <button className={button} type="button" onClick={() => onChoose({ school: candidate })}>
            {copy.main[l]}
          </button>
          {candidate.branches.map((b) => (
            <button
              className={button}
              type="button"
              key={b.key}
              onClick={() => onChoose({ school: candidate, branch: b.key })}
            >
              <strong>{b.name}</strong>
              <span className="block text-xs">{b.address}</span>
            </button>
          ))}
          {!site && (
            <button
              type="button"
              className="cursor-pointer font-semibold text-(--marketing-cobalt)"
              onClick={() => setCandidate(undefined)}
            >
              {copy.choose[l]}
            </button>
          )}
        </>
      ) : (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void search();
            }}
          >
            <label className="block text-sm font-semibold" htmlFor="guide-school">
              {copy.prompt[l]}
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="guide-school"
                autoComplete="off"
                className="min-w-0 flex-1 rounded-lg border border-(--marketing-border-strong) bg-white p-2 text-base"
                value={query}
                disabled={pending}
                maxLength={80}
                minLength={2}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setResults([]);
                  setStatus(undefined);
                }}
              />
              <button
                disabled={pending || query.trim().length < 2}
                className="cursor-pointer rounded-lg bg-(--marketing-navy) px-3 text-white disabled:opacity-50"
              >
                {copy.search[l]}
              </button>
            </div>
          </form>
          <p className="text-xs text-(--marketing-slate)">{copy.hint[l]}</p>
          {status && <p role="status">{copy[status][l]}</p>}
          {results.map((s) => (
            <button
              className={button}
              key={s.ref}
              type="button"
              onClick={() => (s.branches.length ? setCandidate(s) : onChoose({ school: s }))}
            >
              <strong>{s.name}</strong>
              <span className="block text-xs">{s.address}</span>
              <span className="block text-xs text-(--marketing-cobalt)">{s.hostname}</span>
            </button>
          ))}
        </>
      )}
    </div>
  );
}
