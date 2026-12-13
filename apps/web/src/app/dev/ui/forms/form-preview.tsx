"use client";

import { z } from "zod";
import { toast } from "sonner";
import {
  CheckboxField,
  CurrencyField,
  DateField,
  DateRangeField,
  EmailField,
  FileSelectionField,
  FormActions,
  FormErrorSummary,
  FormProvider,
  FormRoot,
  FormSection,
  MultiSelectField,
  NumberField,
  PasswordField,
  PhoneField,
  RadioField,
  SearchableSelectField,
  SelectField,
  SwitchField,
  TextareaField,
  TextField,
  useUnsavedChangesWarning,
  useZodForm,
} from "@arclivo/ui";

const demoFormSchema = z.object({
  fullName: z.string().trim().min(2, "Enter at least 2 characters."),
  email: z.email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters for this sample value."),
  phone: z.string().optional(),
  note: z.string().max(240, "Keep this under 240 characters.").optional(),
  quantity: z.number().int().min(1, "Enter at least one item."),
  currency: z.number().min(0, "Enter a non-negative amount."),
  category: z.string().min(1, "Choose a category."),
  searchableCategory: z.string().min(1, "Choose a searchable category."),
  interests: z.array(z.string()),
  delivery: z.enum(["email", "sms"]),
  enabled: z.boolean(),
  accepted: z.boolean().refine((value) => value, "Confirm the demonstration acknowledgement."),
  startDate: z.date().optional(),
  period: z.object({ from: z.date().optional(), to: z.date().optional() }).optional(),
  attachment: z.instanceof(File).optional(),
});

export function FormPreview() {
  const methods = useZodForm(demoFormSchema, {
    fullName: "",
    email: "",
    password: "",
    phone: "",
    note: "",
    quantity: 1,
    currency: 0,
    category: "",
    searchableCategory: "",
    interests: [],
    delivery: "email",
    enabled: false,
    accepted: false,
    startDate: undefined,
    period: undefined,
    attachment: undefined,
  });
  const formErrors = Object.entries(methods.formState.errors).map(([field, error]) => ({
    field,
    message:
      typeof error === "object" &&
      error !== null &&
      "message" in error &&
      typeof error.message === "string"
        ? error.message
        : "Invalid value",
  }));
  useUnsavedChangesWarning(methods.formState.isDirty);

  const submit = methods.handleSubmit((values) => {
    toast.success("Sample form validated", {
      description: `${values.fullName} · ${values.email}. Nothing was saved to a server.`,
    });
  });

  return (
    <FormProvider methods={methods}>
      <FormRoot onSubmit={submit}>
        <FormErrorSummary errors={formErrors} />
        <FormSection title="Contact details" description="Fields use frontend validation only in this preview.">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              name="fullName"
              label="Full name"
              description="Use a fictional name in this preview."
              placeholder="Jordan Lee"
              required
              autoComplete="name"
            />
            <EmailField name="email" label="Email address" placeholder="jordan@example.test" required />
            <PasswordField
              name="password"
              label="Sample password"
              description="Use a fictional value only; this preview never sends or stores it."
              placeholder="8+ characters"
              required
              autoComplete="new-password"
            />
            <PhoneField name="phone" label="Phone" placeholder="+1 555 0100" />
            <SearchableSelectField
              name="searchableCategory"
              label="Category"
              placeholder="Filter categories"
              options={[
                { label: "Academic", value: "academic" },
                { label: "Operations", value: "operations" },
                { label: "Community", value: "community" },
                { label: "Support", value: "support" },
              ]}
              required
            />
          </div>
          <TextareaField name="note" label="Note" placeholder="Optional notes..." rows={3} />
        </FormSection>

        <FormSection title="Preferences">
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField name="quantity" label="Quantity" min={1} max={100} required />
            <CurrencyField name="currency" label="Amount" currency="USD" min={0} />
            <SelectField
              name="category"
              label="Category selection"
              options={[
                { label: "Academic", value: "academic" },
                { label: "Operations", value: "operations" },
                { label: "Community", value: "community" },
              ]}
              required
            />
            <MultiSelectField
              name="interests"
              label="Interests"
              options={[
                { label: "Learning", value: "learning" },
                { label: "Arts", value: "arts" },
                { label: "Sports", value: "sports" },
              ]}
            />
          </div>
          <RadioField
            name="delivery"
            label="Preferred contact"
            options={[
              { label: "Email", value: "email" },
              { label: "Text message", value: "sms" },
            ]}
          />
          <SwitchField name="enabled" label="Demonstration preference" />
          <CheckboxField
            name="accepted"
            label="Acknowledgement"
            description="This sample does not submit or store real information."
            required
          />
        </FormSection>

        <FormSection title="Dates and file selection" description="File previews use a local object URL; no upload occurs.">
          <div className="grid gap-4 sm:grid-cols-2">
            <DateField name="startDate" label="Start date" />
            <DateRangeField name="period" label="Date range" />
          </div>
          <FileSelectionField
            name="attachment"
            label="Image preview"
            accept="image/png,image/jpeg"
            acceptedMimeTypes={["image/png", "image/jpeg"]}
            maxSizeMb={2}
          />
        </FormSection>

        <FormActions
          submitLabel="Validate sample"
          loading={methods.formState.isSubmitting}
          onCancel={() => methods.reset()}
        />
      </FormRoot>
    </FormProvider>
  );
}
