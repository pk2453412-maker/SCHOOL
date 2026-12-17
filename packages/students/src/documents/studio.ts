// Browser-safe exports for the Arclivo Student Document Studio.
// Client components should import from "@arclivo/students/studio" (never "@arclivo/students" root or "./documents").

export * from "../types/index";
export {
  idCardPhotoConfigSchema,
  idCardDesignConfigSchema,
  printSheetOptionsSchema,
  idCardTemplateSchema,
  idCardGenerateSchema,
  bulkIdCardGenerateSchema,
  certificateDesignConfigSchema,
  certificateDraftSchema,
  certificateActionSchema,
  certificateTemplateSchema,
  type IdCardPhotoConfigInput,
  type IdCardDesignConfigInput,
  type PrintSheetOptionsInput,
  type IdCardTemplateInput,
  type IdCardGenerateInput,
  type BulkIdCardGenerateInput,
  type CertificateDesignConfigInput,
  type CertificateDraftInput,
  type CertificateActionInput,
  type CertificateTemplateInput,
} from "../schemas/index";
export * from "./scene";
export * from "./variables";
export * from "./id-card-templates";
export * from "./certificate-templates";
export * from "./print-sheet";
