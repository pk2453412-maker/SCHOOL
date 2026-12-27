import { useParentT } from "./ParentPrimitives";

export type SessionOption = { id: string; name: string; isCurrent: boolean };

export function AcademicSession({
  options,
  selected,
  onChange,
}: {
  options: SessionOption[];
  selected: string;
  onChange: (id: string) => void;
}) {
  const { t } = useParentT();
  if (options.length < 2) return null;
  return (
    <label className="parent-academic-controls text-sm font-medium">
      {t("Academic Session")}
      <select value={selected} onChange={(e) => onChange(e.target.value)}>
        {options.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
            {s.isCurrent ? " · " + t("Current") : ""}
          </option>
        ))}
      </select>
    </label>
  );
}
