"use client";

import { useEffect, useMemo, useState } from "react";
import {
  useFormContext,
  type ControllerRenderProps,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";
import { Input } from "../input";
import { NativeSelect } from "../primitives/select";
import { FormField, type FormFieldProps } from "./form";

type FieldProps<TFieldValues extends FieldValues> = Omit<FormFieldProps<TFieldValues>, "children">;

export function SearchableSelectField<TFieldValues extends FieldValues>({
  options,
  placeholder = "Search options",
  ...props
}: FieldProps<TFieldValues> & {
  options: Array<{ label: string; value: string }>;
  placeholder?: string;
}) {
  const [query, setQuery] = useState("");
  const visibleOptions = useMemo(
    () =>
      options.filter((option) =>
        option.label.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
      ),
    [options, query],
  );

  return (
    <FormField {...props}>
      {({ field, id, describedBy, invalid }) => (
        <div className="space-y-2">
          <Input
            type="search"
            aria-label={`Search ${props.label}`}
            placeholder={placeholder}
            disabled={props.disabled}
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
          <NativeSelect
            {...field}
            id={id}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            disabled={props.disabled}
            value={typeof field.value === "string" ? field.value : ""}
          >
            <option value="">Select an option</option>
            {visibleOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </NativeSelect>
        </div>
      )}
    </FormField>
  );
}

interface FileControlProps<TFieldValues extends FieldValues> {
  field: ControllerRenderProps<TFieldValues, FieldPath<TFieldValues>>;
  id: string;
  describedBy?: string;
  invalid: boolean;
  accept?: string;
  acceptedMimeTypes?: string[];
  maxSizeMb: number;
  allowPreview: boolean;
  disabled?: boolean;
}

function FileFieldControl<TFieldValues extends FieldValues>({
  field,
  id,
  describedBy,
  invalid,
  accept,
  acceptedMimeTypes,
  maxSizeMb,
  allowPreview,
  disabled,
}: FileControlProps<TFieldValues>) {
  const { clearErrors, setError } = useFormContext<TFieldValues>();
  const [previewUrl, setPreviewUrl] = useState<string>();
  const rawValue: unknown = field.value;
  const file = typeof File !== "undefined" && rawValue instanceof File ? rawValue : undefined;

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const handleChange = (selected: File | undefined) => {
    if (!selected) {
      setPreviewUrl(undefined);
      field.onChange(undefined);
      clearErrors(field.name);
      return;
    }
    if (selected.size > maxSizeMb * 1024 * 1024) {
      setPreviewUrl(undefined);
      field.onChange(undefined);
      setError(field.name, {
        type: "validate",
        message: `Choose a file smaller than ${maxSizeMb} MB.`,
      });
      return;
    }
    if (acceptedMimeTypes?.length && !acceptedMimeTypes.includes(selected.type)) {
      setPreviewUrl(undefined);
      field.onChange(undefined);
      setError(field.name, { type: "validate", message: "This file type is not allowed." });
      return;
    }

    setPreviewUrl(
      allowPreview && selected.type.startsWith("image/")
        ? URL.createObjectURL(selected)
        : undefined,
    );
    clearErrors(field.name);
    setPreviewUrl(
      allowPreview && selected.type.startsWith("image/")
        ? URL.createObjectURL(selected)
        : undefined,
    );
    field.onChange(selected);
  };

  return (
    <div className="space-y-3">
      <Input
        id={id}
        type="file"
        accept={accept}
        disabled={disabled}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        onBlur={field.onBlur}
        onChange={(event) => handleChange(event.currentTarget.files?.[0])}
      />
      {file && (
        <p className="text-muted-foreground text-xs">
          Selected: {file.name} · {(file.size / (1024 * 1024)).toFixed(2)} MB
        </p>
      )}
      {allowPreview && previewUrl && (
        <div
          role="img"
          aria-label={`Local preview of ${file?.name ?? "selected image"}`}
          className="border-border size-24 rounded-md border bg-cover bg-center"
          style={{ backgroundImage: `url("${previewUrl}")` }}
        />
      )}
    </div>
  );
}

export function FileSelectionField<TFieldValues extends FieldValues>({
  accept,
  acceptedMimeTypes,
  maxSizeMb = 10,
  allowPreview = true,
  ...props
}: FieldProps<TFieldValues> & {
  accept?: string;
  acceptedMimeTypes?: string[];
  maxSizeMb?: number;
  allowPreview?: boolean;
}) {
  return (
    <FormField {...props}>
      {({ field, id, describedBy, invalid }) => (
        <FileFieldControl
          field={field}
          id={id}
          describedBy={describedBy}
          invalid={invalid}
          accept={accept}
          acceptedMimeTypes={acceptedMimeTypes}
          maxSizeMb={maxSizeMb}
          allowPreview={allowPreview}
          disabled={props.disabled}
        />
      )}
    </FormField>
  );
}
