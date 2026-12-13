"use client";

import type { FieldValues } from "react-hook-form";
import type { DateRange } from "react-day-picker";
import { Checkbox } from "../primitives/checkbox";
import { DatePicker, DateRangePicker } from "../primitives/date-picker";
import { Label } from "../primitives/label";
import { NativeSelect } from "../primitives/select";
import { RadioGroup, RadioGroupItem } from "../primitives/radio-group";
import { Switch } from "../primitives/switch";
import { FormField, type FormFieldProps } from "./form";

type FieldProps<TFieldValues extends FieldValues> = Omit<FormFieldProps<TFieldValues>, "children">;

export interface FieldOption {
  label: string;
  value: string;
}

export function SelectField<TFieldValues extends FieldValues>({
  options,
  placeholder = "Select an option",
  ...props
}: FieldProps<TFieldValues> & { options: FieldOption[]; placeholder?: string }) {
  return (
    <FormField {...props}>
      {({ field, id, describedBy, invalid }) => (
        <NativeSelect
          {...field}
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          disabled={props.disabled}
          value={typeof field.value === "string" ? field.value : ""}
        >
          <option value="">{placeholder}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </NativeSelect>
      )}
    </FormField>
  );
}

export function MultiSelectField<TFieldValues extends FieldValues>({
  options,
  ...props
}: FieldProps<TFieldValues> & { options: FieldOption[] }) {
  return (
    <FormField {...props}>
      {({ field, id, describedBy }) => (
        <NativeSelect
          {...field}
          id={id}
          multiple
          aria-describedby={describedBy}
          value={
            Array.isArray(field.value)
              ? field.value.filter((value: unknown): value is string => typeof value === "string")
              : []
          }
          disabled={props.disabled}
          onChange={(event) =>
            field.onChange(Array.from(event.currentTarget.selectedOptions, (option) => option.value))
          }
          className="h-auto min-h-24 py-2"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </NativeSelect>
      )}
    </FormField>
  );
}

export function CheckboxField<TFieldValues extends FieldValues>({
  ...props
}: FieldProps<TFieldValues>) {
  return (
    <FormField {...props}>
      {({ field, id, describedBy, invalid }) => (
        <div className="flex items-start gap-2.5">
          <Checkbox
            id={id}
            checked={field.value === true}
            onCheckedChange={(checked) => field.onChange(checked === true)}
            onBlur={field.onBlur}
            name={field.name}
            ref={field.ref}
            disabled={props.disabled}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
          />
        </div>
      )}
    </FormField>
  );
}

export function RadioField<TFieldValues extends FieldValues>({
  options,
  ...props
}: FieldProps<TFieldValues> & { options: FieldOption[] }) {
  return (
    <FormField {...props}>
      {({ field, id, describedBy }) => (
        <RadioGroup
          id={id}
          value={typeof field.value === "string" ? field.value : ""}
          onValueChange={field.onChange}
          onBlur={field.onBlur}
          name={field.name}
          disabled={props.disabled}
          aria-describedby={describedBy}
          aria-labelledby={`${id}-label`}
          className="grid gap-3"
        >
          {options.map((option) => {
            const optionId = `${id}-${option.value}`;
            return (
              <div key={option.value} className="flex items-center gap-2">
                <RadioGroupItem id={optionId} value={option.value} />
                <Label htmlFor={optionId}>{option.label}</Label>
              </div>
            );
          })}
        </RadioGroup>
      )}
    </FormField>
  );
}

export function SwitchField<TFieldValues extends FieldValues>({
  ...props
}: FieldProps<TFieldValues>) {
  return (
    <FormField {...props}>
      {({ field, id, describedBy }) => (
        <div className="flex items-center gap-3">
          <Switch
            id={id}
            checked={field.value === true}
            onCheckedChange={field.onChange}
            onBlur={field.onBlur}
            name={field.name}
            ref={field.ref}
            disabled={props.disabled}
            aria-describedby={describedBy}
            aria-labelledby={`${id}-label`}
          />
        </div>
      )}
    </FormField>
  );
}

export function DateField<TFieldValues extends FieldValues>({
  placeholder,
  ...props
}: FieldProps<TFieldValues> & { placeholder?: string }) {
  return (
    <FormField {...props}>
      {({ field, id, describedBy, invalid }) => (
        <div id={id} aria-describedby={describedBy} aria-invalid={invalid || undefined}>
          <DatePicker
            value={(field.value as unknown) instanceof Date ? (field.value as Date) : undefined}
            onChange={field.onChange}
            placeholder={placeholder}
            disabled={props.disabled}
            label={props.label}
            aria-describedby={describedBy}
          />
        </div>
      )}
    </FormField>
  );
}

function isDateRange(value: unknown): value is DateRange {
  return (
    typeof value === "object" &&
    value !== null &&
    (!("from" in value) || value.from === undefined || value.from instanceof Date) &&
    (!("to" in value) || value.to === undefined || value.to instanceof Date)
  );
}

export function DateRangeField<TFieldValues extends FieldValues>({
  placeholder,
  ...props
}: FieldProps<TFieldValues> & { placeholder?: string }) {
  return (
    <FormField {...props}>
      {({ field, id, describedBy, invalid }) => (
        <div id={id} aria-describedby={describedBy} aria-invalid={invalid || undefined}>
          <DateRangePicker
            value={isDateRange(field.value) ? field.value : undefined}
            onChange={field.onChange}
            placeholder={placeholder}
            disabled={props.disabled}
            label={props.label}
            aria-describedby={describedBy}
          />
        </div>
      )}
    </FormField>
  );
}
