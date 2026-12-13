"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  FormProvider as ReactHookFormProvider,
  useController,
  useFormContext,
  useForm,
  type Control,
  type ControllerFieldState,
  type ControllerRenderProps,
  type DefaultValues,
  type FieldPath,
  type FieldValues,
  type RegisterOptions,
  type UseFormReturn,
} from "react-hook-form";
import { useEffect, useId, type FormEvent, type ReactNode } from "react";
import { z } from "zod";
import { cn } from "../../lib/cn";
import { ErrorText, HelpText } from "../primitives/typography";
import { Label } from "../primitives/label";
import { Button } from "../button";

export function useZodForm<TSchema extends z.ZodObject>(
  schema: TSchema,
  defaultValues?: DefaultValues<z.input<TSchema>>,
) {
  return useForm<z.input<TSchema>, unknown, z.output<TSchema>>({
    resolver: zodResolver(schema),
    defaultValues,
  });
}

export function FormProvider<
  TFieldValues extends FieldValues,
  TContext,
  TTransformedValues extends FieldValues | undefined,
>({
  methods,
  children,
}: {
  methods: UseFormReturn<TFieldValues, TContext, TTransformedValues>;
  children: ReactNode;
}) {
  return <ReactHookFormProvider {...methods}>{children}</ReactHookFormProvider>;
}

export function FormRoot({
  onSubmit,
  children,
  className,
}: {
  onSubmit(event: FormEvent<HTMLFormElement>): void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <form noValidate onSubmit={onSubmit} className={cn("space-y-5", className)}>
      {children}
    </form>
  );
}

export interface FormFieldRenderProps<TFieldValues extends FieldValues> {
  field: ControllerRenderProps<TFieldValues, FieldPath<TFieldValues>>;
  fieldState: ControllerFieldState;
  id: string;
  describedBy?: string;
  invalid: boolean;
}

export interface FormFieldProps<TFieldValues extends FieldValues> {
  name: FieldPath<TFieldValues>;
  label: string;
  description?: string;
  required?: boolean;
  disabled?: boolean;
  control?: Control<TFieldValues>;
  rules?: RegisterOptions<TFieldValues, FieldPath<TFieldValues>>;
  className?: string;
  children(props: FormFieldRenderProps<TFieldValues>): ReactNode;
}

export function FormField<TFieldValues extends FieldValues>({
  name,
  label,
  description,
  required = false,
  disabled,
  control,
  rules,
  className,
  children,
}: FormFieldProps<TFieldValues>) {
  const { control: contextControl } = useFormContext<TFieldValues>();
  const { field, fieldState } = useController({
    name,
    control: control ?? contextControl,
    disabled,
    rules,
  });
  const id = useId();
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = fieldState.error ? `${id}-error` : undefined;
  const describedBy = [descriptionId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("grid gap-2", className)}>
      <Label id={`${id}-label`} htmlFor={id} className="flex items-center gap-1">
        {label}
        {required && (
          <span aria-label="required" className="text-destructive">
            *
          </span>
        )}
      </Label>
      {children({ field, fieldState, id, describedBy, invalid: Boolean(fieldState.error) })}
      {description && <HelpText id={descriptionId}>{description}</HelpText>}
      {fieldState.error?.message && <ErrorText id={errorId}>{fieldState.error.message}</ErrorText>}
    </div>
  );
}

export function FormSection({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <fieldset className={cn("space-y-4 rounded-lg border border-border p-4 sm:p-5", className)}>
      <legend className="px-1 text-sm font-semibold text-foreground">{title}</legend>
      {description && <p className="-mt-2 text-sm text-muted-foreground">{description}</p>}
      {children}
    </fieldset>
  );
}

export function FormActions({
  cancelLabel = "Cancel",
  submitLabel = "Save changes",
  onCancel,
  loading = false,
  className,
}: {
  cancelLabel?: string;
  submitLabel?: string;
  onCancel?: () => void;
  loading?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end", className)}>
      {onCancel && (
        <Button type="button" variant="outline" onClick={onCancel} disabled={loading}>
          {cancelLabel}
        </Button>
      )}
      <Button type="submit" loading={loading}>
        {submitLabel}
      </Button>
    </div>
  );
}

export function RequiredFieldIndicator() {
  return (
    <span className="text-xs text-muted-foreground">
      <span className="mr-1 text-destructive" aria-hidden="true">*</span>
      Required
    </span>
  );
}

export function FormErrorSummary({
  errors,
}: {
  errors: Array<{ field: string; message: string }>;
}) {
  if (errors.length === 0) return null;

  return (
    <div role="alert" aria-labelledby="form-errors-title" className="rounded-md border border-destructive/30 bg-destructive/5 p-4">
      <h2 id="form-errors-title" className="text-sm font-semibold text-destructive">
        Check the following fields
      </h2>
      <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-foreground">
        {errors.map((error) => (
          <li key={`${error.field}-${error.message}`}>
            <span className="font-medium">{error.field}:</span> {error.message}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function useUnsavedChangesWarning(shouldWarn: boolean) {
  useEffect(() => {
    if (!shouldWarn) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [shouldWarn]);
}
