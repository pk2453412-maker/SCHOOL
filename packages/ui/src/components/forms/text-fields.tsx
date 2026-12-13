"use client";

import type { FieldValues } from "react-hook-form";
import { FormField, type FormFieldProps } from "./form";
import { Input } from "../input";
import { Textarea } from "../primitives/textarea";

type FieldProps<TFieldValues extends FieldValues> = Omit<
  FormFieldProps<TFieldValues>,
  "children"
>;

type TextFieldProps<TFieldValues extends FieldValues> = FieldProps<TFieldValues> & {
  type?: "text" | "email" | "password" | "tel" | "search";
  autoComplete?: string;
  placeholder?: string;
  inputClassName?: string;
};

export function TextField<TFieldValues extends FieldValues>({
  type = "text",
  autoComplete,
  placeholder,
  inputClassName,
  ...props
}: TextFieldProps<TFieldValues>) {
  return (
    <FormField {...props}>
      {({ field, id, describedBy, invalid }) => (
        <Input
          {...field}
          id={id}
          type={type}
          autoComplete={autoComplete}
          placeholder={placeholder}
          disabled={props.disabled}
          aria-describedby={describedBy}
          invalid={invalid}
          className={inputClassName}
          value={field.value ?? ""}
        />
      )}
    </FormField>
  );
}

export function EmailField<TFieldValues extends FieldValues>(props: FieldProps<TFieldValues> & { placeholder?: string }) {
  return <TextField {...props} type="email" autoComplete="email" />;
}

export function PasswordField<TFieldValues extends FieldValues>({
  autoComplete = "current-password",
  ...props
}: FieldProps<TFieldValues> & { placeholder?: string; autoComplete?: string }) {
  return <TextField {...props} type="password" autoComplete={autoComplete} />;
}

export function PhoneField<TFieldValues extends FieldValues>(props: FieldProps<TFieldValues> & { placeholder?: string }) {
  return <TextField {...props} type="tel" autoComplete="tel" />;
}

export function NumberField<TFieldValues extends FieldValues>({
  ...props
}: FieldProps<TFieldValues> & { min?: number; max?: number; step?: number; placeholder?: string }) {
  return (
    <FormField {...props}>
      {({ field, id, describedBy, invalid }) => (
        <Input
          {...field}
          id={id}
          type="number"
          min={props.min}
          max={props.max}
          step={props.step}
          placeholder={props.placeholder}
          disabled={props.disabled}
          aria-describedby={describedBy}
          invalid={invalid}
          value={field.value ?? ""}
          onChange={(event) =>
            field.onChange(event.currentTarget.value === "" ? undefined : event.currentTarget.valueAsNumber)
          }
        />
      )}
    </FormField>
  );
}

export function CurrencyField<TFieldValues extends FieldValues>(
  props: FieldProps<TFieldValues> & { currency?: string; min?: number; placeholder?: string },
) {
  const currency = props.currency ?? "USD";
  return (
    <FormField {...props}>
      {({ field, id, describedBy, invalid }) => (
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
            {currency}
          </span>
          <Input
            {...field}
            id={id}
            type="number"
            min={props.min ?? 0}
            step="0.01"
            placeholder={props.placeholder}
            disabled={props.disabled}
            aria-describedby={describedBy}
            invalid={invalid}
            className="pl-14"
            value={field.value ?? ""}
            onChange={(event) =>
              field.onChange(event.currentTarget.value === "" ? undefined : event.currentTarget.valueAsNumber)
            }
          />
        </div>
      )}
    </FormField>
  );
}

export function TextareaField<TFieldValues extends FieldValues>({
  ...props
}: FieldProps<TFieldValues> & { placeholder?: string; rows?: number }) {
  return (
    <FormField {...props}>
      {({ field, id, describedBy, invalid }) => (
        <Textarea
          {...field}
          id={id}
          rows={props.rows}
          placeholder={props.placeholder}
          disabled={props.disabled}
          aria-describedby={describedBy}
          invalid={invalid}
          value={field.value ?? ""}
        />
      )}
    </FormField>
  );
}
