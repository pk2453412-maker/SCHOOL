"use client";

import { useState } from "react";
import { Button, Card, CardContent, CardHeader, CardTitle, Checkbox, InlineAlert, Input, Label, NativeSelect } from "@arclivo/ui";

export function StudentSettingsClient({
  initialConfig,
  initialCustomFields,
}: {
  initialConfig: { prefix: string; includeYear: boolean; sequenceLength: number; startingNumber: number; separator: string };
  initialCustomFields: Array<{ id: string; field_key: string; label: string; field_type: string; is_sensitive: boolean }>;
}) {
  const [prefix, setPrefix] = useState(initialConfig.prefix);
  const [includeYear, setIncludeYear] = useState(initialConfig.includeYear);
  const [sequenceLength, setSequenceLength] = useState(initialConfig.sequenceLength);
  const [startingNumber, setStartingNumber] = useState(initialConfig.startingNumber);
  const [fields, setFields] = useState(initialCustomFields);
  const [fieldKey, setFieldKey] = useState("");
  const [fieldLabel, setFieldLabel] = useState("");
  const [fieldType, setFieldType] = useState("TEXT");
  const [msg, setMsg] = useState<string | null>(null);

  const saveNumberConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/school/students/metadata", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "SAVE_NUMBER_CONFIG",
        config: { prefix, includeYear, sequenceLength: Number(sequenceLength), startingNumber: Number(startingNumber), separator: "-" },
      }),
    });
    setMsg(res.ok ? "Admission number format saved cleanly." : "Failed to save format.");
  };

  const addCustomField = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/school/students/custom-fields", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fieldKey,
        label: fieldLabel,
        fieldType,
        isSensitive: false,
      }),
    });
    if (res.ok) {
      setFields((prev) => [...prev, { id: String(Date.now()), field_key: fieldKey, label: fieldLabel, field_type: fieldType, is_sensitive: false }]);
      setFieldKey("");
      setFieldLabel("");
      setMsg("Custom student field added cleanly.");
    } else {
      const json = (await res.json()) as { error?: { message: string } };
      setMsg(json.error?.message ?? "Custom field validation blocked this definition.");
    }
  };

  return (
    <div className="space-y-4">
      {msg ? <InlineAlert variant="info" title="Student Settings" message={msg} /> : null}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Automatic Admission Number Series</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={saveNumberConfig} className="grid gap-3 text-xs sm:grid-cols-4">
            <div>
              <Label>Prefix</Label>
              <Input value={prefix} onChange={(e) => setPrefix(e.target.value)} />
            </div>
            <div>
              <Label>Padding Length</Label>
              <Input type="number" min={3} max={8} value={sequenceLength} onChange={(e) => setSequenceLength(Number(e.target.value))} />
            </div>
            <div>
              <Label>Starting Sequence</Label>
              <Input type="number" min={1} value={startingNumber} onChange={(e) => setStartingNumber(Number(e.target.value))} />
            </div>
            <div className="flex items-end gap-3">
              <label className="flex items-center gap-1.5 pb-2">
                <Checkbox checked={includeYear} onCheckedChange={(v) => setIncludeYear(Boolean(v))} /> Include year
              </label>
              <Button type="submit" size="sm">Save Series</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Custom Student Fields ({fields.length})</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-xs">
          <form onSubmit={addCustomField} className="grid gap-3 sm:grid-cols-4">
            <div>
              <Label>Key (snake_case)</Label>
              <Input value={fieldKey} onChange={(e) => setFieldKey(e.target.value)} placeholder="house_color" required />
            </div>
            <div>
              <Label>Display Label</Label>
              <Input value={fieldLabel} onChange={(e) => setFieldLabel(e.target.value)} placeholder="School House" required />
            </div>
            <div>
              <Label>Type</Label>
              <NativeSelect value={fieldType} onChange={(e) => setFieldType(e.target.value)}>
                <option value="TEXT">Text</option>
                <option value="NUMBER">Number</option>
                <option value="DATE">Date</option>
                <option value="BOOLEAN">Boolean</option>
              </NativeSelect>
            </div>
            <div className="flex items-end">
              <Button type="submit" size="sm" variant="outline">Add Custom Field</Button>
            </div>
          </form>
          {fields.map((f) => (
            <div key={f.id} className="flex justify-between rounded border border-border px-3 py-2">
              <span><strong>{f.label}</strong> ({f.field_key})</span>
              <span className="text-muted-foreground">{f.field_type}{f.is_sensitive ? " · Sensitive" : ""}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
