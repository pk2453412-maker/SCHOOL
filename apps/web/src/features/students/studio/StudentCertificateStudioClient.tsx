"use client";

import "@/styles/student-studio-fonts.css";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";

const subscribeOriginNoop = () => () => {};
import {
  buildCertificateScene,
  CERTIFICATE_PAPER_DIMENSIONS,
  CERTIFICATE_TEMPLATE_PRESETS,
  CERTIFICATE_TYPE_CATALOG,
  CERTIFICATE_VARIABLES,
  getCertificateCatalogEntry,
  interpolateCertificateText,
  resolveCertificateDesign,
  sanitizeCertificatePlainText,
  type CertificatePaperFormat,
  type CertificateTemplateKey,
  type CertificateType,
  type CertificateVariableContext,
  type DocumentFontPresetKey,
  type StudentCertificateDesignConfig,
  type StudentCertificateSnapshot,
} from "@arclivo/students/studio";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  InlineAlert,
  Input,
  Label,
  Progress,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@arclivo/ui";
import {
  AlertTriangle,
  Archive,
  Award,
  CheckCircle2,
  Download,
  FileCheck2,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  Palette,
  PenTool,
  Printer,
  RotateCw,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
} from "lucide-react";
import { BrandingAndSignatureDialog } from "./BrandingAndSignatureDialog";
import { DocumentPreviewCanvas } from "./DocumentPreviewCanvas";
import { StudioWorkspaceShell } from "./StudioWorkspaceShell";
import { TemplateGalleryModal, type TemplateGalleryCardItem } from "./TemplateGalleryModal";
import {
  extractDesignFromSavedCertTemplate,
  FONT_PRESET_OPTIONS,
  type CertificateHistoryRecord,
  type StudioContextPayload,
  type StudioStudentRecord,
} from "./types";

interface CertificateEditorState {
  certificateType: CertificateType;
  title: string;
  introText: string;
  bodyTemplate: string;
  closingText: string;
  achievement: string;
  eventName: string;
  eventDate: string;
  purpose: string;
  remarks: string;
  signatoryName: string;
  signatoryTitle: string;
  design: StudentCertificateDesignConfig;
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function openBlobPrintDialog(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const win = window.open(url, "_blank", "noopener,noreferrer");
  if (!win) {
    triggerBlobDownload(blob, "student-certificate-print.pdf");
    return;
  }
  setTimeout(() => {
    try {
      win.focus();
      win.print();
    } catch {
      // ignore
    }
  }, 700);
}

export function StudentCertificateStudioClient({
  initialContext,
}: {
  initialContext: StudioContextPayload;
}) {
  const [ctx, setCtx] = useState<StudioContextPayload>(initialContext);
  const [brandingOpen, setBrandingOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const clientOrigin = useSyncExternalStore(
    subscribeOriginNoop,
    () => (typeof window !== "undefined" ? window.location.origin : "https://arclivo.school"),
    () => "https://arclivo.school",
  );

  const createInitialState = useCallback(
    (certType: CertificateType = "BONAFIDE"): CertificateEditorState => {
      const cat = getCertificateCatalogEntry(certType);
      return {
        certificateType: cat.type,
        title: cat.defaultTitle,
        introText: cat.defaultIntro,
        bodyTemplate: cat.defaultBodyTemplate,
        closingText: cat.defaultClosing,
        achievement: "Science & Mathematics Academic Excellence Award",
        eventName: "Annual Inter-School Olympiad 2026",
        eventDate: new Date().toISOString().slice(0, 10),
        purpose: "Official Verification / Passport & Scholarship Application",
        remarks: "",
        signatoryName: initialContext.branding.signatoryName,
        signatoryTitle: initialContext.branding.signatoryTitle,
        design: resolveCertificateDesign(
          { templateKey: cat.recommendedTemplateKey },
          {
            primaryColorHex: initialContext.branding.primaryColorHex,
            secondaryColorHex: initialContext.branding.secondaryColorHex,
            accentColorHex: initialContext.branding.accentColorHex,
          },
        ),
      };
    },
    [initialContext.branding],
  );

  const [historyStack, setHistoryStack] = useState<{
    past: CertificateEditorState[];
    present: CertificateEditorState;
    future: CertificateEditorState[];
  }>(() => ({
    past: [],
    present: createInitialState("BONAFIDE"),
    future: [],
  }));
  const state = historyStack.present;

  const pushState = useCallback(
    (updater: Partial<CertificateEditorState> | ((prev: CertificateEditorState) => CertificateEditorState)) => {
      setHistoryStack((prev) => {
        const next =
          typeof updater === "function"
            ? updater(prev.present)
            : { ...prev.present, ...updater };
        return {
          past: [...prev.past.slice(-24), prev.present],
          present: next,
          future: [],
        };
      });
    },
    [],
  );

  const updateDesign = useCallback(
    (partial: Partial<StudentCertificateDesignConfig>) => {
      pushState((prev) => ({
        ...prev,
        design: { ...prev.design, ...partial },
      }));
    },
    [pushState],
  );

  const undo = () => {
    setHistoryStack((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1]!;
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future],
      };
    });
  };

  const redo = () => {
    setHistoryStack((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0]!;
      return {
        past: [...prev.past, prev.present],
        present: next,
        future: prev.future.slice(1),
      };
    });
  };

  const resetDesign = () => {
    pushState(createInitialState(state.certificateType));
  };

  // Student selection
  const [searchTerm, setSearchTerm] = useState("");
  const [branchFilter, setBranchFilter] = useState("ALL");
  const [classFilter, setClassFilter] = useState("ALL");
  const [sectionFilter, setSectionFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [previewStudentId, setPreviewStudentId] = useState<string>(
    initialContext.students[0]?.id ?? "",
  );
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>(
    initialContext.students[0] ? [initialContext.students[0].id] : [],
  );
  const [useSampleData, setUseSampleData] = useState(initialContext.students.length === 0);

  // Saved templates
  const [savedTemplateName, setSavedTemplateName] = useState("");
  const [savedTemplateReviewed, setSavedTemplateReviewed] = useState(true);
  const [savedTemplateDefault, setSavedTemplateDefault] = useState(false);
  const [selectedSavedTemplateId, setSelectedSavedTemplateId] = useState("");

  // Operations & feedback
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    variant: "success" | "error" | "warning" | "info";
    message: string;
  } | null>(null);
  const [bulkReport, setBulkReport] = useState<{
    succeededCount: number;
    failed: Array<{ studentId: string; studentName?: string; reason: string }>;
  } | null>(null);

  // History table controls
  const [historySearch, setHistorySearch] = useState("");
  const [historyStatus, setHistoryStatus] = useState("ALL");
  const [historyType, setHistoryType] = useState("ALL");
  const [selectedCertIds, setSelectedCertIds] = useState<string[]>([]);
  const [reasonModal, setReasonModal] = useState<{
    action: "CANCEL" | "REISSUE";
    cert: CertificateHistoryRecord;
  } | null>(null);
  const [actionReason, setActionReason] = useState("");

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return ctx.students.filter((stu) => {
      if (branchFilter !== "ALL" && stu.branchId !== branchFilter) return false;
      if (classFilter !== "ALL" && stu.className !== classFilter) return false;
      if (sectionFilter !== "ALL" && stu.sectionName !== sectionFilter) return false;
      if (statusFilter !== "ALL" && stu.lifecycleStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        stu.fullName.toLowerCase().includes(q) ||
        stu.admissionNumber.toLowerCase().includes(q)
      );
    });
  }, [ctx.students, branchFilter, classFilter, sectionFilter, statusFilter, searchTerm]);

  const activeStudent: StudioStudentRecord | null = useMemo(() => {
    return (
      ctx.students.find((s) => s.id === previewStudentId) ??
      filteredStudents[0] ??
      ctx.students[0] ??
      null
    );
  }, [ctx.students, previewStudentId, filteredStudents]);

  const activeCatalogEntry = useMemo(
    () => getCertificateCatalogEntry(state.certificateType),
    [state.certificateType],
  );

  const buildSnapshotAndValidation = useCallback(
    (designOverride?: Partial<StudentCertificateDesignConfig>) => {
      const today = new Date().toISOString().slice(0, 10);
      const effectiveDesign = resolveCertificateDesign(
        { ...state.design, ...(designOverride ?? {}) },
        {
          primaryColorHex: ctx.branding.primaryColorHex,
          secondaryColorHex: ctx.branding.secondaryColorHex,
          accentColorHex: ctx.branding.accentColorHex,
        },
      );

      const stu: StudioStudentRecord =
        !useSampleData && activeStudent
          ? activeStudent
          : {
              id: "sample",
              admissionNumber: "SPS-2026-0101",
              fullName: "Aarav Sharma · आर्यन शर्मा",
              rollNumber: "14",
              className: "Grade 10",
              sectionName: "A",
              branchId: ctx.branches[0]?.id ?? "main",
              branchName: ctx.branches[0]?.name ?? "Main Campus",
              academicSessionId: ctx.academicSessions[0]?.id ?? "sess",
              academicSessionName: ctx.academicSessions.find((s) => s.isCurrent)?.name ?? "2026-2027",
              lifecycleStatus: "ACTIVE",
              hasActiveEnrollment: true,
              hasPhoto: false,
              photoAssetId: null,
              admissionDate: "2021-04-01",
              dateOfBirth: "2010-08-14",
              guardianPrimaryName: "Rajesh Sharma",
              latestIdCardId: null,
              latestIdCardNumber: null,
              latestIdCardStatus: null,
            };

      const varCtx: CertificateVariableContext = {
        "student.fullName": stu.fullName,
        "student.admissionNumber": stu.admissionNumber,
        "student.rollNumber": stu.rollNumber,
        "student.className": stu.className,
        "student.sectionName": stu.sectionName,
        "student.classSection": stu.className
          ? `${stu.className}${stu.sectionName ? ` (${stu.sectionName})` : ""}`
          : null,
        "student.branchName": stu.branchName,
        "student.admissionDate": stu.admissionDate,
        "school.name": ctx.branding.schoolName,
        "school.legalName": ctx.branding.legalName,
        "school.code": ctx.branding.schoolCode,
        "school.address": ctx.branding.address,
        "school.phone": ctx.branding.phone,
        "school.email": ctx.branding.email,
        "school.educationBoard": ctx.branding.educationBoard,
        "school.affiliationNumber": ctx.branding.affiliationNumber,
        "academicSession.name": stu.academicSessionName ?? "2026-2027",
        "certificate.number": "SAMPLE-PREVIEW",
        "certificate.issueDate": today,
        "certificate.purpose": state.purpose || null,
        "certificate.achievement": state.achievement || null,
        "certificate.eventName": state.eventName || null,
        "certificate.eventDate": state.eventDate || null,
        "certificate.remarks": state.remarks || null,
        "signatory.name": state.signatoryName || ctx.branding.signatoryName,
        "signatory.designation": state.signatoryTitle || ctx.branding.signatoryTitle,
      };

      const bodyInterp = interpolateCertificateText(state.bodyTemplate, varCtx);
      const introInterp = state.introText ? interpolateCertificateText(state.introText, varCtx) : null;
      const closingInterp = state.closingText ? interpolateCertificateText(state.closingText, varCtx) : null;

      const snapshot: StudentCertificateSnapshot = {
        certificateNumber: "SAMPLE-PREVIEW",
        certificateType: state.certificateType,
        schoolName: ctx.branding.schoolName,
        schoolLegalName: ctx.branding.legalName,
        schoolCode: ctx.branding.schoolCode,
        schoolAddress: ctx.branding.address,
        schoolPhone: ctx.branding.phone,
        schoolEmail: ctx.branding.email,
        educationBoard: ctx.branding.educationBoard,
        affiliationNumber: ctx.branding.affiliationNumber,
        branchName: stu.branchName,
        studentName: stu.fullName,
        admissionNumber: stu.admissionNumber,
        rollNumber: stu.rollNumber,
        dateOfBirth: stu.dateOfBirth,
        academicSessionName: stu.academicSessionName ?? "2026-2027",
        className: stu.className,
        sectionName: stu.sectionName,
        guardianPrimaryName: stu.guardianPrimaryName,
        admissionDate: stu.admissionDate ?? today,
        issuedAt: today,
        signatoryTitle: state.signatoryTitle || ctx.branding.signatoryTitle,
        signatoryName: state.signatoryName || ctx.branding.signatoryName,
        remarks: state.remarks || null,
        title: sanitizeCertificatePlainText(state.title || activeCatalogEntry.defaultTitle),
        introText: introInterp?.renderedText ?? null,
        bodyText: bodyInterp.renderedText,
        closingText: closingInterp?.renderedText ?? null,
        achievement: state.achievement || null,
        eventName: state.eventName || null,
        eventDate: state.eventDate || null,
        purpose: state.purpose || null,
        qrVerifyUrl: `${clientOrigin}/verify/certificate?sample=1`,
        qrShortCode: "SAMPLE-QR",
        templateKey: effectiveDesign.templateKey,
        design: effectiveDesign,
        isDraftWatermark: true,
      };

      const missingKeys = [
        ...bodyInterp.missingKeys,
        ...(introInterp?.missingKeys ?? []),
        ...(closingInterp?.missingKeys ?? []),
      ];
      const unknownKeys = [
        ...bodyInterp.unknownKeys,
        ...(introInterp?.unknownKeys ?? []),
        ...(closingInterp?.unknownKeys ?? []),
      ];

      return {
        snapshot,
        effectiveDesign,
        studentRecord: stu,
        missingKeys: [...new Set(missingKeys)],
        unknownKeys: [...new Set(unknownKeys)],
      };
    },
    [state, ctx.branding, ctx.branches, ctx.academicSessions, activeStudent, useSampleData, activeCatalogEntry.defaultTitle, clientOrigin],
  );

  const previewBuilt = useMemo(() => buildSnapshotAndValidation(), [buildSnapshotAndValidation]);

  const certAssets = useMemo(
    () => ({
      schoolLogoSrc: ctx.branding.logoDataUri,
      signatureImageSrc: ctx.branding.signatureDataUri,
      sealImageSrc: ctx.branding.sealDataUri,
    }),
    [ctx.branding.logoDataUri, ctx.branding.signatureDataUri, ctx.branding.sealDataUri],
  );

  const previewScene = useMemo(
    () => buildCertificateScene(previewBuilt.snapshot, certAssets),
    [previewBuilt.snapshot, certAssets],
  );

  const readinessWarnings = useMemo(() => {
    const warns: string[] = [];
    if (previewBuilt.missingKeys.length > 0) {
      warns.push(`Missing variable value(s): ${previewBuilt.missingKeys.join(", ")}`);
    }
    if (previewBuilt.unknownKeys.length > 0) {
      warns.push(`Unsupported variable token(s): ${previewBuilt.unknownKeys.join(", ")}`);
    }
    if (!useSampleData && activeCatalogEntry.requiresActiveEnrollment && !previewBuilt.studentRecord.hasActiveEnrollment) {
      warns.push(`${activeCatalogEntry.label} issuance requires an active enrollment record.`);
    }
    if (!ctx.branding.hasSignature && state.design.showSignature) {
      warns.push("Official signature image is not uploaded yet.");
    }
    return warns;
  }, [previewBuilt, useSampleData, activeCatalogEntry, ctx.branding.hasSignature, state.design.showSignature]);

  const galleryItems: TemplateGalleryCardItem[] = useMemo(() => {
    return CERTIFICATE_TEMPLATE_PRESETS.map((preset) => {
      const built = buildSnapshotAndValidation({
        templateKey: preset.key,
        paperFormat: preset.defaults.paperFormat,
        widthMm: preset.defaults.widthMm,
        heightMm: preset.defaults.heightMm,
        borderStyle: preset.defaults.borderStyle,
        headingFontFamily: preset.defaults.headingFontFamily,
        fontFamily: preset.defaults.fontFamily,
        textAlign: preset.defaults.textAlign,
      });
      return {
        key: preset.key,
        name: preset.name,
        subtitle: preset.tagline,
        category: preset.category,
        orientationLabel: preset.defaults.paperFormat.replace("_", " "),
        dimensionsLabel: `${preset.defaults.widthMm} × ${preset.defaults.heightMm} mm`,
        scene: buildCertificateScene(built.snapshot, certAssets),
      };
    });
  }, [buildSnapshotAndValidation, certAssets]);

  const refreshContext = async () => {
    try {
      const res = await fetch("/api/v1/school/students/documents/context?mode=certificates", {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json.data) {
        setCtx(json.data);
      }
    } catch {
      // ignore
    }
  };

  const handleSelectCertificateType = (nextType: CertificateType) => {
    const cat = getCertificateCatalogEntry(nextType);
    pushState((prev) => ({
      ...prev,
      certificateType: cat.type,
      title: cat.defaultTitle,
      introText: cat.defaultIntro,
      bodyTemplate: cat.defaultBodyTemplate,
      closingText: cat.defaultClosing,
      design: resolveCertificateDesign(
        { templateKey: cat.recommendedTemplateKey },
        {
          primaryColorHex: ctx.branding.primaryColorHex,
          secondaryColorHex: ctx.branding.secondaryColorHex,
          accentColorHex: ctx.branding.accentColorHex,
        },
      ),
    }));
  };

  const handleSelectTemplatePreset = (key: CertificateTemplateKey) => {
    const nextDesign = resolveCertificateDesign(
      { templateKey: key },
      {
        primaryColorHex: ctx.branding.primaryColorHex,
        secondaryColorHex: ctx.branding.secondaryColorHex,
        accentColorHex: ctx.branding.accentColorHex,
      },
    );
    updateDesign(nextDesign);
    setSelectedSavedTemplateId("");
  };

  const handleApplySavedTemplate = (id: string) => {
    setSelectedSavedTemplateId(id);
    const tpl = ctx.certificateTemplates.find((t) => t.id === id);
    if (!tpl) return;
    const extracted = extractDesignFromSavedCertTemplate(tpl);
    pushState((prev) => ({
      ...prev,
      certificateType: tpl.certificateType as CertificateType,
      title: tpl.headerTitle,
      bodyTemplate: tpl.bodyTemplate,
      introText: extracted.introText ?? prev.introText,
      closingText: extracted.closingText ?? prev.closingText,
      signatoryName: tpl.signatoryName || prev.signatoryName,
      signatoryTitle: tpl.signatoryTitle || prev.signatoryTitle,
      design: resolveCertificateDesign(extracted.design, {
        primaryColorHex: ctx.branding.primaryColorHex,
        secondaryColorHex: ctx.branding.secondaryColorHex,
        accentColorHex: ctx.branding.accentColorHex,
      }),
    }));
    setFeedback({ variant: "info", message: `Loaded school template "${tpl.name}" (v${tpl.version}).` });
  };

  const insertVariable = (varKey: string) => {
    pushState((prev) => ({
      ...prev,
      bodyTemplate: `${prev.bodyTemplate}${prev.bodyTemplate.endsWith(" ") || prev.bodyTemplate === "" ? "" : " "}{{${varKey}}}`,
    }));
  };

  const handleSaveTemplate = async () => {
    if (!savedTemplateName.trim()) {
      setFeedback({ variant: "warning", message: "Provide a template name before saving." });
      return;
    }
    setBusyAction("save-template");
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/school/students/certificates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SAVE_TEMPLATE",
          name: savedTemplateName.trim(),
          certificateType: state.certificateType,
          title: state.title.trim(),
          introText: state.introText,
          bodyTemplate: state.bodyTemplate,
          closingText: state.closingText,
          defaultSignatoryTitle: state.signatoryTitle || "Principal",
          defaultSignatoryName: state.signatoryName || undefined,
          isReviewedBySchool: savedTemplateReviewed,
          isDefault: savedTemplateDefault,
          design: state.design,
        }),
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        setFeedback({ variant: "error", message: json?.error?.message ?? "Failed to save certificate template." });
        return;
      }
      setSavedTemplateName("");
      await refreshContext();
      setFeedback({
        variant: "success",
        message: `Saved certificate template "${json.data.name}" (version ${json.data.version ?? 1}).`,
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSampleDownload = async (format: "PDF" | "PNG", printAfter = false) => {
    setBusyAction(`sample-${format}`);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/school/students/certificates/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SAMPLE",
          studentId: activeStudent?.id,
          certificateType: state.certificateType,
          title: state.title,
          introText: state.introText,
          bodyText: state.bodyTemplate,
          closingText: state.closingText,
          achievement: state.achievement || null,
          eventName: state.eventName || null,
          eventDate: state.eventDate || null,
          purpose: state.purpose || null,
          remarks: state.remarks || null,
          signatoryName: state.signatoryName || null,
          signatoryTitle: state.signatoryTitle || "Principal",
          format,
          design: state.design,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setFeedback({ variant: "error", message: err?.error?.message ?? "Sample export failed." });
        return;
      }
      const blob = await res.blob();
      if (printAfter) {
        openBlobPrintDialog(blob);
      } else {
        triggerBlobDownload(
          blob,
          `sample-${state.certificateType.toLowerCase()}.${format === "PNG" ? "png" : "pdf"}`,
        );
      }
      setFeedback({
        variant: "success",
        message: `Exported watermarked ${format} preview without consuming official certificate sequences.`,
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleBulkOrSingleAction = async (
    actionMode: "DRAFT_ONLY" | "ISSUE_IMMEDIATELY",
    exportFormat: "NONE" | "PDF_COMBINED" | "ZIP_INDIVIDUAL",
  ) => {
    if (selectedStudentIds.length === 0) {
      setFeedback({ variant: "warning", message: "Select at least one student first." });
      return;
    }
    if (actionMode === "ISSUE_IMMEDIATELY" && (previewBuilt.missingKeys.length > 0 || previewBuilt.unknownKeys.length > 0)) {
      setFeedback({
        variant: "error",
        message: `Fix missing or invalid certificate variables before official issuance: ${[...previewBuilt.missingKeys, ...previewBuilt.unknownKeys].join(", ")}`,
      });
      return;
    }
    setBusyAction(`bulk-${actionMode}`);
    setFeedback(null);
    setBulkReport(null);
    try {
      const savedTpl = ctx.certificateTemplates.find((t) => t.id === selectedSavedTemplateId);
      const res = await fetch("/api/v1/school/students/certificates/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "BULK",
          returnEnvelope: true,
          studentIds: selectedStudentIds,
          certificateType: state.certificateType,
          title: state.title,
          introText: state.introText,
          bodyTemplate: state.bodyTemplate,
          closingText: state.closingText,
          achievement: state.achievement || null,
          eventName: state.eventName || null,
          eventDate: state.eventDate || null,
          purpose: state.purpose || null,
          remarks: state.remarks || null,
          signatoryName: state.signatoryName || null,
          signatoryTitle: state.signatoryTitle || "Principal",
          templateId: savedTpl?.id ?? null,
          templateVersion: savedTpl?.version ?? 1,
          design: state.design,
          actionMode,
          exportFormat,
        }),
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        setFeedback({ variant: "error", message: json?.error?.message ?? "Certificate operation failed." });
        return;
      }
      const data = json.data as {
        succeeded: Array<{ certificateId: string }>;
        failed: Array<{ studentId: string; studentName?: string; reason: string }>;
        artifact: { fileName: string; mimeType: string; base64: string } | null;
      };
      if (data.artifact) {
        const bytes = Uint8Array.from(atob(data.artifact.base64), (c) => c.charCodeAt(0));
        triggerBlobDownload(new Blob([bytes], { type: data.artifact.mimeType }), data.artifact.fileName);
      }
      setBulkReport({ succeededCount: data.succeeded.length, failed: data.failed });
      setFeedback({
        variant: data.failed.length > 0 ? "warning" : "success",
        message: `${actionMode === "ISSUE_IMMEDIATELY" ? "Issued" : "Drafted"} ${data.succeeded.length} certificate(s)${data.failed.length > 0 ? ` (${data.failed.length} skipped — see report)` : ""}.`,
      });
      await refreshContext();
    } finally {
      setBusyAction(null);
    }
  };

  const handleWorkflowTransition = async (
    certificateId: string,
    workflowAction: "APPROVE" | "ISSUE" | "CANCEL" | "REISSUE",
    reason?: string,
  ) => {
    setBusyAction(`wf-${certificateId}`);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/school/students/certificates/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "TRANSITION",
          certificateId,
          workflowAction,
          reason,
        }),
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        setFeedback({ variant: "error", message: json?.error?.message ?? "Workflow action failed." });
        return;
      }
      setFeedback({
        variant: "success",
        message:
          workflowAction === "ISSUE"
            ? `Issued official certificate ${json.data.certificateNumber} cleanly.`
            : `Updated certificate workflow status to ${json.data.status}.`,
      });
      setReasonModal(null);
      setActionReason("");
      await refreshContext();
    } finally {
      setBusyAction(null);
    }
  };

  const handleBundleDownload = async (format: "PDF_COMBINED" | "ZIP_INDIVIDUAL") => {
    if (selectedCertIds.length === 0) return;
    setBusyAction(`bundle-${format}`);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/school/students/certificates/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "DOWNLOAD_BUNDLE",
          certificateIds: selectedCertIds,
          format,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setFeedback({ variant: "error", message: err?.error?.message ?? "Bundle export failed." });
        return;
      }
      const blob = await res.blob();
      triggerBlobDownload(
        blob,
        `certificates-bundle-${selectedCertIds.length}.${format === "ZIP_INDIVIDUAL" ? "zip" : "pdf"}`,
      );
    } finally {
      setBusyAction(null);
    }
  };

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return ctx.certificateHistory.filter((item) => {
      if (historyStatus !== "ALL" && item.status !== historyStatus) return false;
      if (historyType !== "ALL" && item.certificateType !== historyType) return false;
      if (!q) return true;
      return (
        item.certificateNumber.toLowerCase().includes(q) ||
        item.studentName.toLowerCase().includes(q) ||
        item.admissionNumber.toLowerCase().includes(q)
      );
    });
  }, [ctx.certificateHistory, historySearch, historyStatus, historyType]);

  const leftPanel = (
    <div className="space-y-4 text-xs">
      {/* Certificate Type */}
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold">Certificate Type (16 Types)</Label>
        <select
          aria-label="Certificate type"
          value={state.certificateType}
          onChange={(e) => handleSelectCertificateType(e.target.value as CertificateType)}
          className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs"
        >
          {(["STATUTORY", "ACADEMIC_ENROLLMENT", "ACHIEVEMENT_AWARD", "CUSTOM"] as const).map((group) => (
            <optgroup
              key={group}
              label={
                group === "STATUTORY"
                  ? "Statutory & Official"
                  : group === "ACADEMIC_ENROLLMENT"
                    ? "Academic & Enrollment"
                    : group === "ACHIEVEMENT_AWARD"
                      ? "Achievements & Participation"
                      : "Custom Templates"
              }
            >
              {CERTIFICATE_TYPE_CATALOG.filter((c) => c.group === group).map((c) => (
                <option key={c.type} value={c.type}>
                  {c.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <p className="text-[10px] text-muted-foreground">{activeCatalogEntry.description}</p>
        <div className="flex flex-wrap gap-1 pt-0.5">
          <Badge variant={activeCatalogEntry.requiresApproval ? "warning" : "info"} className="text-[10px]">
            {activeCatalogEntry.requiresApproval ? "Approval Required" : "Direct Authorized Draft"}
          </Badge>
          {activeCatalogEntry.requiresActiveEnrollment ? (
            <Badge variant="outline" className="text-[10px]">Active Enrollment Check</Badge>
          ) : null}
        </div>
      </div>

      {/* Template Gallery Picker */}
      <div className="space-y-1.5 border-t border-border pt-3">
        <div className="flex items-center justify-between">
          <Label className="text-xs font-semibold">Certificate Template (12)</Label>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setGalleryOpen(true)}
            className="h-7 gap-1 px-2 text-[11px]"
          >
            <LayoutGrid className="size-3" /> Gallery
          </Button>
        </div>
        <select
          aria-label="Certificate design preset"
          value={state.design.templateKey}
          onChange={(e) => handleSelectTemplatePreset(e.target.value as CertificateTemplateKey)}
          className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs"
        >
          {CERTIFICATE_TEMPLATE_PRESETS.map((p) => (
            <option key={p.key} value={p.key}>
              {p.name} ({p.category})
            </option>
          ))}
        </select>

        {ctx.certificateTemplates.length > 0 ? (
          <div className="space-y-1 pt-1">
            <Label className="text-[11px] text-muted-foreground">Saved School Templates</Label>
            <select
              aria-label="Saved school certificate templates"
              value={selectedSavedTemplateId}
              onChange={(e) => handleApplySavedTemplate(e.target.value)}
              className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="">— Preset Starter —</option>
              {ctx.certificateTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.certificateType} v{t.version}{t.isDefault ? " · Default" : ""})
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      {/* Paper Format & Margins */}
      <div className="grid grid-cols-2 gap-2 border-t border-border pt-3">
        <div className="col-span-2 space-y-1">
          <Label className="text-[11px]">Paper Format</Label>
          <select
            aria-label="Paper format"
            value={state.design.paperFormat}
            onChange={(e) => {
              const fmt = e.target.value as CertificatePaperFormat;
              if (fmt === "CUSTOM") {
                updateDesign({ paperFormat: fmt });
              } else {
                const dims = CERTIFICATE_PAPER_DIMENSIONS[fmt];
                updateDesign({ paperFormat: fmt, widthMm: dims.widthMm, heightMm: dims.heightMm });
              }
            }}
            className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
          >
            <option value="A4_LANDSCAPE">A4 Landscape (297 × 210 mm)</option>
            <option value="A4_PORTRAIT">A4 Portrait (210 × 297 mm)</option>
            <option value="A5_LANDSCAPE">A5 Landscape (210 × 148 mm)</option>
            <option value="A5_PORTRAIT">A5 Portrait (148 × 210 mm)</option>
            <option value="CUSTOM">Custom Dimensions (mm)</option>
          </select>
        </div>

        {state.design.paperFormat === "CUSTOM" ? (
          <>
            <div className="space-y-1">
              <Label className="text-[10px]">Width (mm)</Label>
              <Input
                type="number"
                min={100}
                max={420}
                value={state.design.widthMm}
                onChange={(e) =>
                  updateDesign({ widthMm: Math.max(100, Math.min(420, Number(e.target.value) || 210)) })
                }
                className="h-8 font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px]">Height (mm)</Label>
              <Input
                type="number"
                min={100}
                max={420}
                value={state.design.heightMm}
                onChange={(e) =>
                  updateDesign({ heightMm: Math.max(100, Math.min(420, Number(e.target.value) || 297)) })
                }
                className="h-8 font-mono text-xs"
              />
            </div>
          </>
        ) : null}

        <div className="col-span-2 space-y-1">
          <div className="flex justify-between text-[11px]">
            <span>Print-Safe Margin</span>
            <span className="font-mono">{state.design.marginMm} mm</span>
          </div>
          <input
            type="range"
            min={8}
            max={30}
            step={1}
            value={state.design.marginMm}
            onChange={(e) => updateDesign({ marginMm: Number(e.target.value) })}
            className="w-full accent-primary"
          />
        </div>
      </div>

      {/* Student Picker */}
      <div className="space-y-2 border-t border-border pt-3">
        <div className="flex items-center justify-between">
          <Label className="flex items-center gap-1.5 text-xs font-semibold">
            <Users className="size-3.5 text-primary" />
            <span>Students ({filteredStudents.length})</span>
          </Label>
          <Badge variant="info" className="text-[10px]">{selectedStudentIds.length} Selected</Badge>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-muted-foreground" />
          <Input
            data-testid="student-search-input"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search student or admission #..."
            className="h-8 pl-8 text-xs"
          />
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <select
            aria-label="Filter by branch"
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="h-8 rounded-md border border-border bg-background px-2 text-[11px]"
          >
            <option value="ALL">All Branches</option>
            {ctx.branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
          <select
            aria-label="Filter by class"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="h-8 rounded-md border border-border bg-background px-2 text-[11px]"
          >
            <option value="ALL">All Classes</option>
            {ctx.classes.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            aria-label="Filter by section"
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="h-8 rounded-md border border-border bg-background px-2 text-[11px]"
          >
            <option value="ALL">All Sections</option>
            {ctx.sections.map((s) => (
              <option key={s} value={s}>Sec {s}</option>
            ))}
          </select>
          <select
            aria-label="Filter by lifecycle status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 rounded-md border border-border bg-background px-2 text-[11px]"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Only</option>
            <option value="WITHDRAWN">Withdrawn</option>
            <option value="TRANSFERRED">Transferred</option>
            <option value="GRADUATED">Graduated</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setSelectedStudentIds(filteredStudents.slice(0, 100).map((s) => s.id))}
            className="h-7 flex-1 text-[11px]"
          >
            Select Filtered
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setSelectedStudentIds([])}
            className="h-7 px-2 text-[11px]"
          >
            Clear
          </Button>
        </div>

        <div className="max-h-52 space-y-1 overflow-y-auto rounded-lg border border-border p-1.5">
          {filteredStudents.slice(0, 600).map((stu) => {
            const checked = selectedStudentIds.includes(stu.id);
            const isPreview = activeStudent?.id === stu.id && !useSampleData;
            return (
              <div
                key={stu.id}
                data-testid={`student-row-${stu.admissionNumber}`}
                onClick={() => {
                  setPreviewStudentId(stu.id);
                  setUseSampleData(false);
                }}
                className={`flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 transition ${
                  isPreview ? "bg-primary/10 ring-1 ring-primary/40" : "hover:bg-muted/60"
                }`}
              >
                <Checkbox
                  checked={checked}
                  onClick={(e) => e.stopPropagation()}
                  onCheckedChange={(val) =>
                    setSelectedStudentIds((prev) =>
                      val ? [...new Set([...prev, stu.id])].slice(0, 100) : prev.filter((id) => id !== stu.id),
                    )
                  }
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-foreground">{stu.fullName}</div>
                  <div className="truncate text-[10px] text-muted-foreground">
                    {stu.admissionNumber}
                    {stu.className ? ` · ${stu.className}` : ""}
                    {!stu.hasActiveEnrollment ? " · Inactive Enr." : ""}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  const rightPanel = (
    <Tabs defaultValue="content" className="w-full text-xs">
      <TabsList className="grid w-full grid-cols-3">
        <TabsTrigger value="content" className="gap-1 text-[11px]">
          <PenTool className="size-3" /> Content
        </TabsTrigger>
        <TabsTrigger value="design" className="gap-1 text-[11px]">
          <Palette className="size-3" /> Design
        </TabsTrigger>
        <TabsTrigger value="save" className="gap-1 text-[11px]">
          <Save className="size-3" /> Template
        </TabsTrigger>
      </TabsList>

      {/* CONTENT & VARIABLES TAB */}
      <TabsContent value="content" className="mt-3 space-y-2.5">
        <div className="space-y-1">
          <Label className="text-[11px]">Certificate Title</Label>
          <Input
            value={state.title}
            onChange={(e) => pushState({ title: e.target.value })}
            className="h-8 text-xs font-semibold"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px]">Introductory Line</Label>
          <Input
            value={state.introText}
            onChange={(e) => pushState({ introText: e.target.value })}
            className="h-8 text-xs"
          />
        </div>
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <Label className="text-[11px]">Certificate Body Statement</Label>
            <span className="text-[10px] text-muted-foreground">Safe typed placeholders</span>
          </div>
          <Textarea
            rows={5}
            value={state.bodyTemplate}
            onChange={(e) => pushState({ bodyTemplate: e.target.value })}
            className="text-xs leading-relaxed"
          />
          <div className="space-y-1 pt-1">
            <span className="text-[10px] font-medium text-muted-foreground">Insert Variable:</span>
            <div className="flex flex-wrap gap-1">
              {CERTIFICATE_VARIABLES.slice(0, 12).map((v) => (
                <button
                  key={v.key}
                  type="button"
                  onClick={() => insertVariable(v.key)}
                  className="rounded border border-border bg-muted/40 px-1.5 py-0.5 font-mono text-[10px] text-foreground hover:bg-primary/10 hover:text-primary"
                >
                  {`{{${v.key}}}`}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 border-t border-border pt-2">
          <div className="space-y-1">
            <Label className="text-[11px]">Achievement / Award Title</Label>
            <Input
              value={state.achievement}
              onChange={(e) => pushState({ achievement: e.target.value })}
              className="h-8 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-[11px]">Event / Program Name</Label>
              <Input
                value={state.eventName}
                onChange={(e) => pushState({ eventName: e.target.value })}
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Event Date</Label>
              <Input
                value={state.eventDate}
                onChange={(e) => pushState({ eventDate: e.target.value })}
                className="h-8 text-xs"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Official Purpose (for Bonafide / Study)</Label>
            <Input
              value={state.purpose}
              onChange={(e) => pushState({ purpose: e.target.value })}
              className="h-8 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Remarks</Label>
            <Input
              value={state.remarks}
              onChange={(e) => pushState({ remarks: e.target.value })}
              placeholder="Optional official remarks"
              className="h-8 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Closing Line</Label>
            <Input
              value={state.closingText}
              onChange={(e) => pushState({ closingText: e.target.value })}
              className="h-8 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-[11px]">Signatory Name</Label>
              <Input
                value={state.signatoryName}
                onChange={(e) => pushState({ signatoryName: e.target.value })}
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Designation</Label>
              <Input
                value={state.signatoryTitle}
                onChange={(e) => pushState({ signatoryTitle: e.target.value })}
                className="h-8 text-xs"
              />
            </div>
          </div>
        </div>
      </TabsContent>

      {/* DESIGN & BRANDING TAB */}
      <TabsContent value="design" className="mt-3 space-y-3">
        <div className="flex items-center justify-between rounded-lg border border-border bg-muted/20 p-2">
          <div>
            <div className="font-semibold text-foreground">{ctx.branding.schoolName}</div>
            <div className="text-[10px] text-muted-foreground">
              {ctx.branding.hasSignature ? "Signature ready" : "No signature uploaded"} ·{" "}
              {ctx.branding.hasSeal ? "Seal uploaded" : "Vector crest seal"}
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setBrandingOpen(true)}
            className="h-7 gap-1 px-2 text-[11px]"
          >
            <Settings2 className="size-3" /> Branding
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {[
            ["Primary", "primaryColorHex"],
            ["Secondary", "secondaryColorHex"],
            ["Accent Gold", "accentColorHex"],
            ["Paper Tint", "backgroundColorHex"],
            ["Ink Text", "textColorHex"],
          ].map(([label, key]) => {
            const k = key as keyof Pick<
              StudentCertificateDesignConfig,
              "primaryColorHex" | "secondaryColorHex" | "accentColorHex" | "backgroundColorHex" | "textColorHex"
            >;
            return (
              <div key={key} className="space-y-1">
                <Label className="text-[11px]">{label}</Label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={state.design[k]}
                    onChange={(e) => updateDesign({ [k]: e.target.value })}
                    className="h-7 w-7 cursor-pointer rounded border border-border bg-transparent p-0"
                  />
                  <Input
                    value={state.design[k]}
                    onChange={(e) => {
                      if (/^#[0-9a-fA-F]{6}$/.test(e.target.value)) {
                        updateDesign({ [k]: e.target.value });
                      }
                    }}
                    className="h-7 font-mono text-[11px]"
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="space-y-2 border-t border-border pt-3">
          <div className="space-y-1">
            <Label className="text-[11px]">Heading Display Font</Label>
            <select
              aria-label="Heading font"
              value={state.design.headingFontFamily}
              onChange={(e) =>
                updateDesign({ headingFontFamily: e.target.value as DocumentFontPresetKey })
              }
              className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
            >
              {FONT_PRESET_OPTIONS.map((f) => (
                <option key={f.key} value={f.key}>{f.label}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Body Typography Font</Label>
            <select
              aria-label="Body font"
              value={state.design.fontFamily}
              onChange={(e) =>
                updateDesign({ fontFamily: e.target.value as DocumentFontPresetKey })
              }
              className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
            >
              {FONT_PRESET_OPTIONS.map((f) => (
                <option key={f.key} value={f.key}>{f.label}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span>Typography Scale</span>
              <span className="font-mono">{state.design.fontScale.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.85}
              max={1.2}
              step={0.05}
              value={state.design.fontScale}
              onChange={(e) => updateDesign({ fontScale: Number(e.target.value) })}
              className="w-full accent-primary"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-border pt-3">
          <div className="space-y-1">
            <Label className="text-[11px]">Border Frame</Label>
            <select
              aria-label="Border frame style"
              value={state.design.borderStyle}
              onChange={(e) =>
                updateDesign({
                  borderStyle: e.target.value as StudentCertificateDesignConfig["borderStyle"],
                })
              }
              className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="ornate">Ornate Corner Crest</option>
              <option value="double">Double Royal Frame</option>
              <option value="classic">Classic Academic</option>
              <option value="minimal">Minimalist Top Rule</option>
              <option value="none">Clean Borderless</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Text Align</Label>
            <select
              aria-label="Text align"
              value={state.design.textAlign}
              onChange={(e) =>
                updateDesign({ textAlign: e.target.value as "left" | "center" })
              }
              className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="center">Centered Formal</option>
              <option value="left">Left Statutory</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Logo Placement</Label>
            <select
              aria-label="Logo placement"
              value={state.design.logoPosition}
              onChange={(e) =>
                updateDesign({
                  logoPosition: e.target.value as StudentCertificateDesignConfig["logoPosition"],
                })
              }
              className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="top-center">Top Center</option>
              <option value="top-left">Top Left</option>
              <option value="top-right">Top Right</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Signatory Position</Label>
            <select
              aria-label="Signatory placement"
              value={state.design.signatoryPosition}
              onChange={(e) =>
                updateDesign({
                  signatoryPosition: e.target.value as StudentCertificateDesignConfig["signatoryPosition"],
                })
              }
              className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="bottom-right">Bottom Right</option>
              <option value="bottom-center">Bottom Center</option>
              <option value="bottom-left">Bottom Left</option>
            </select>
          </div>
        </div>

        <div className="space-y-1 border-t border-border pt-2">
          {(
            [
              ["Show School Logo", "showLogo"],
              ["Show Official Seal / Crest", "showSeal"],
              ["Show Authorized Signature", "showSignature"],
              ["Show Verification QR Code", "showQrCode"],
              ["Subtle Security Watermark", "showWatermark"],
            ] as const
          ).map(([label, key]) => (
            <label key={key} className="flex cursor-pointer items-center justify-between py-1">
              <span className="text-[11px]">{label}</span>
              <Switch
                checked={state.design[key]}
                onCheckedChange={(v) => updateDesign({ [key]: v })}
              />
            </label>
          ))}
        </div>
      </TabsContent>

      {/* SAVE REUSABLE TEMPLATE TAB */}
      <TabsContent value="save" className="mt-3 space-y-3">
        <div className="rounded-lg border border-border bg-muted/20 p-3">
          <h3 className="font-semibold text-foreground">Reusable School Certificate Template</h3>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Saving increments version history automatically while preserving immutable snapshots on previously issued certificates.
          </p>
        </div>

        {ctx.permissions.canManageSettings ? (
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-[11px]">Template Name</Label>
              <Input
                value={savedTemplateName}
                onChange={(e) => setSavedTemplateName(e.target.value)}
                placeholder={`e.g. Official ${activeCatalogEntry.label}`}
                className="h-8 text-xs"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-[11px]">
              <Checkbox
                checked={savedTemplateReviewed}
                onCheckedChange={(v) => setSavedTemplateReviewed(Boolean(v))}
              />
              <span>Reviewed & approved by school management</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-[11px]">
              <Checkbox
                checked={savedTemplateDefault}
                onCheckedChange={(v) => setSavedTemplateDefault(Boolean(v))}
              />
              <span>Set as default template for {activeCatalogEntry.label}</span>
            </label>
            <Button
              type="button"
              size="sm"
              loading={busyAction === "save-template"}
              onClick={handleSaveTemplate}
              className="w-full gap-1.5 text-xs"
            >
              <Save className="size-3.5" /> Save Versioned Template
            </Button>
          </div>
        ) : (
          <InlineAlert
            variant="warning"
            message="Saving school-wide certificate templates requires School Settings permission."
          />
        )}
      </TabsContent>
    </Tabs>
  );

  const centerStage = (
    <div className="flex h-full flex-col gap-3">
      {feedback ? <InlineAlert variant={feedback.variant} message={feedback.message} /> : null}

      {bulkReport ? (
        <div className="rounded-xl border border-border bg-card p-3 text-xs">
          <div className="flex items-center justify-between font-semibold">
            <span>Batch Certificate Report</span>
            <span>
              Processed: {bulkReport.succeededCount} · Skipped/Failed: {bulkReport.failed.length}
            </span>
          </div>
          {bulkReport.failed.length > 0 ? (
            <ul className="mt-2 list-disc space-y-1 pl-4 text-destructive">
              {bulkReport.failed.map((f, i) => (
                <li key={i}>
                  {f.studentName ?? f.studentId}: {f.reason}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {busyAction?.startsWith("bulk-") ? (
        <div className="space-y-1.5 rounded-xl border border-border bg-card p-3">
          <div className="flex justify-between text-xs font-medium">
            <span>Validating variables and rendering certificates...</span>
            <span>{selectedStudentIds.length} selected</span>
          </div>
          <Progress value={72} />
        </div>
      ) : null}

      <div className="flex-1">
        <DocumentPreviewCanvas
          scene={previewScene}
          titleBadge={`${activeCatalogEntry.label} · ${CERTIFICATE_TEMPLATE_PRESETS.find((p) => p.key === state.design.templateKey)?.name ?? state.design.templateKey}`}
          dimensionsLabel={`${state.design.widthMm} × ${state.design.heightMm} mm · ${state.design.paperFormat.replace("_", " ")}`}
          canUndo={historyStack.past.length > 0}
          canRedo={historyStack.future.length > 0}
          onUndo={undo}
          onRedo={redo}
          onReset={resetDesign}
          onRegenerate={refreshContext}
          dataSourceToggle={
            <div className="flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setUseSampleData(false)}
                className={`rounded px-1.5 py-0.5 font-medium ${!useSampleData ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
              >
                Student Data
              </button>
              <button
                type="button"
                onClick={() => setUseSampleData(true)}
                className={`rounded px-1.5 py-0.5 font-medium ${useSampleData ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
              >
                Sample
              </button>
            </div>
          }
          statusBanner={
            readinessWarnings.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-amber-700 dark:text-amber-300">
                <AlertTriangle className="size-3.5 shrink-0" />
                <span>{readinessWarnings.join(" · ")}</span>
              </div>
            ) : state.certificateType === "TRANSFER" || state.certificateType === "SCHOOL_LEAVING" ? (
              <div className="flex items-center gap-2 text-[11px] text-blue-700 dark:text-blue-300">
                <ShieldCheck className="size-3.5 shrink-0" />
                <span>
                  Previewing or drafting a {activeCatalogEntry.label} never alters student enrollment status automatically.
                </span>
              </div>
            ) : null
          }
        />
      </div>

      {/* Generation & Approval Action Bar */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Sample Export:
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                loading={busyAction === "sample-PDF"}
                onClick={() => handleSampleDownload("PDF")}
                className="h-8 gap-1 text-xs"
              >
                <Download className="size-3.5" /> Draft PDF
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                loading={busyAction === "sample-PNG"}
                onClick={() => handleSampleDownload("PNG")}
                className="h-8 gap-1 text-xs"
              >
                <ImageIcon className="size-3.5" /> PNG
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleSampleDownload("PDF", true)}
                className="h-8 gap-1 text-xs"
              >
                <Printer className="size-3.5" /> Print
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {ctx.permissions.canIssueCertificate ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  loading={busyAction === "bulk-DRAFT_ONLY"}
                  disabled={selectedStudentIds.length === 0}
                  onClick={() => handleBulkOrSingleAction("DRAFT_ONLY", "NONE")}
                  className="h-8 gap-1 text-xs"
                >
                  <FileText className="size-3.5" /> Draft ({selectedStudentIds.length})
                </Button>
              ) : null}

              {ctx.permissions.canIssueCertificate && ctx.permissions.canApproveCertificate ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    loading={busyAction === "bulk-ISSUE_IMMEDIATELY"}
                    disabled={selectedStudentIds.length === 0}
                    onClick={() => handleBulkOrSingleAction("ISSUE_IMMEDIATELY", "PDF_COMBINED")}
                    className="h-8 gap-1 text-xs"
                  >
                    <ShieldCheck className="size-3.5" /> Approve, Issue & Download PDF ({selectedStudentIds.length})
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={selectedStudentIds.length === 0}
                    onClick={() => handleBulkOrSingleAction("ISSUE_IMMEDIATELY", "ZIP_INDIVIDUAL")}
                    className="h-8 gap-1 text-xs"
                  >
                    <Archive className="size-3.5" /> Issue ZIP
                  </Button>
                </>
              ) : (
                <Badge variant="warning" className="text-xs">
                  {ctx.permissions.canIssueCertificate
                    ? "Approval permission needed for direct official issuance"
                    : "Official issuance restricted (read-only preview)"}
                </Badge>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const bottomHistorySection = (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Certificate Approval Queue & Official Register
            </h2>
            <p className="text-xs text-muted-foreground">
              Draft → Approve → Issue immutable serial numbers with cryptographic QR verification, PDF/PNG exports, and audited reissues.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="Search number, student..."
              className="h-8 w-44 text-xs"
            />
            <select
              aria-label="Filter certificate history status"
              value={historyStatus}
              onChange={(e) => setHistoryStatus(e.target.value)}
              className="h-8 rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="ALL">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="APPROVED">Approved</option>
              <option value="ISSUED">Issued</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="SUPERSEDED">Superseded</option>
            </select>
            <select
              aria-label="Filter certificate history type"
              value={historyType}
              onChange={(e) => setHistoryType(e.target.value)}
              className="h-8 rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="ALL">All Types</option>
              {CERTIFICATE_TYPE_CATALOG.map((c) => (
                <option key={c.type} value={c.type}>{c.label}</option>
              ))}
            </select>
            {selectedCertIds.length > 0 ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  loading={busyAction === "bundle-PDF_COMBINED"}
                  onClick={() => handleBundleDownload("PDF_COMBINED")}
                  className="h-8 gap-1 text-xs"
                >
                  <FileText className="size-3.5" /> Combined PDF ({selectedCertIds.length})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  loading={busyAction === "bundle-ZIP_INDIVIDUAL"}
                  onClick={() => handleBundleDownload("ZIP_INDIVIDUAL")}
                  className="h-8 gap-1 text-xs"
                >
                  <Archive className="size-3.5" /> Export ZIP
                </Button>
              </>
            ) : null}
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <EmptyState
            title="No certificates recorded yet"
            description="Draft or issue certificates above to track approvals, serial numbers, and official downloads."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/30 text-[11px] text-muted-foreground uppercase">
                <tr>
                  <th className="p-2.5">
                    <Checkbox
                      checked={
                        filteredHistory.length > 0 &&
                        filteredHistory.every((c) => selectedCertIds.includes(c.id))
                      }
                      onCheckedChange={(v) =>
                        setSelectedCertIds(v ? filteredHistory.slice(0, 100).map((c) => c.id) : [])
                      }
                    />
                  </th>
                  <th className="p-2.5">Certificate #</th>
                  <th className="p-2.5">Type</th>
                  <th className="p-2.5">Student</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5">Approved / Issued By</th>
                  <th className="p-2.5 text-right">Workflow & Export</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredHistory.map((cert) => (
                  <tr key={cert.id} className="hover:bg-muted/20">
                    <td className="p-2.5">
                      <Checkbox
                        checked={selectedCertIds.includes(cert.id)}
                        onCheckedChange={(v) =>
                          setSelectedCertIds((prev) =>
                            v ? [...new Set([...prev, cert.id])] : prev.filter((id) => id !== cert.id),
                          )
                        }
                      />
                    </td>
                    <td className="p-2.5 font-mono font-semibold text-foreground">
                      {cert.certificateNumber}
                    </td>
                    <td className="p-2.5 text-muted-foreground">
                      {getCertificateCatalogEntry(cert.certificateType as CertificateType).label}
                    </td>
                    <td className="p-2.5">
                      <div className="font-medium text-foreground">{cert.studentName}</div>
                      <div className="text-[10px] text-muted-foreground">{cert.admissionNumber}</div>
                    </td>
                    <td className="p-2.5">
                      <Badge
                        variant={
                          cert.status === "ISSUED"
                            ? "success"
                            : cert.status === "APPROVED"
                              ? "info"
                              : cert.status === "DRAFT"
                                ? "warning"
                                : "destructive"
                        }
                        className="text-[10px]"
                      >
                        {cert.status}
                      </Badge>
                    </td>
                    <td className="p-2.5 text-muted-foreground">
                      <div>{cert.issuedByName ?? cert.approvedByName ?? "Pending"}</div>
                      <div className="text-[10px]">{cert.issuedDate ?? cert.createdAt.slice(0, 10)}</div>
                    </td>
                    <td className="p-2.5 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1">
                        {cert.status === "DRAFT" && ctx.permissions.canApproveCertificate ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            loading={busyAction === `wf-${cert.id}`}
                            onClick={() => handleWorkflowTransition(cert.id, "APPROVE")}
                            className="h-7 px-2 text-[11px]"
                          >
                            Approve
                          </Button>
                        ) : null}
                        {cert.status === "APPROVED" && ctx.permissions.canIssueCertificate ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            loading={busyAction === `wf-${cert.id}`}
                            onClick={() => handleWorkflowTransition(cert.id, "ISSUE")}
                            className="h-7 px-2 text-[11px]"
                          >
                            Issue #
                          </Button>
                        ) : null}
                        <a
                          href={`/api/v1/school/students/certificates/export?certificateId=${encodeURIComponent(cert.id)}&format=pdf`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-7 items-center gap-1 rounded border border-border px-2 text-[11px] hover:bg-muted"
                        >
                          <FileText className="size-3" /> PDF
                        </a>
                        <a
                          href={`/api/v1/school/students/certificates/export?certificateId=${encodeURIComponent(cert.id)}&format=png`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-7 items-center gap-1 rounded border border-border px-2 text-[11px] hover:bg-muted"
                        >
                          PNG
                        </a>
                        {(cert.status === "ISSUED" || cert.status === "CANCELLED") &&
                        ctx.permissions.canIssueCertificate ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setReasonModal({ action: "REISSUE", cert });
                              setActionReason("");
                            }}
                            className="h-7 px-2 text-[11px]"
                          >
                            Reissue
                          </Button>
                        ) : null}
                        {cert.status !== "CANCELLED" &&
                        cert.status !== "SUPERSEDED" &&
                        ctx.permissions.canApproveCertificate ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setReasonModal({ action: "CANCEL", cert });
                              setActionReason("");
                            }}
                            className="h-7 px-2 text-[11px] text-destructive"
                          >
                            Cancel
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <>
      <StudioWorkspaceShell
        heading="Certificate Design & Issuance Studio"
        subheading="Craft formal statutory certificates and commemorative awards with live preview, safe typed variables, school seals, and verifiable serial numbering."
        headerActions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setGalleryOpen(true)}
              className="gap-1.5"
            >
              <Sparkles className="size-3.5" /> 12 Templates
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setBrandingOpen(true)}
              className="gap-1.5"
            >
              <Settings2 className="size-3.5" /> Seal & Signature
            </Button>
          </div>
        }
        statsStrip={
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card>
              <CardContent className="flex items-center justify-between p-3.5">
                <div>
                  <p className="text-[11px] text-muted-foreground">Draft Queue</p>
                  <p className="mt-0.5 text-lg font-bold">{ctx.stats.draftCertificates}</p>
                </div>
                <FileText className="size-5 text-amber-500/80" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-3.5">
                <div>
                  <p className="text-[11px] text-muted-foreground">Ready to Issue</p>
                  <p className="mt-0.5 text-lg font-bold">{ctx.stats.approvedCertificates}</p>
                </div>
                <FileCheck2 className="size-5 text-blue-500/80" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-3.5">
                <div>
                  <p className="text-[11px] text-muted-foreground">Issued Official</p>
                  <p className="mt-0.5 text-lg font-bold">{ctx.stats.issuedCertificates}</p>
                </div>
                <CheckCircle2 className="size-5 text-emerald-500/80" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-3.5">
                <div>
                  <p className="text-[11px] text-muted-foreground">Saved Templates</p>
                  <p className="mt-0.5 text-lg font-bold">{ctx.stats.customTemplates}</p>
                </div>
                <Award className="size-5 text-indigo-500/80" />
              </CardContent>
            </Card>
          </div>
        }
        leftPanelTitle="Type & Students"
        leftPanel={leftPanel}
        centerStage={centerStage}
        rightPanelTitle="Content & Styling"
        rightPanel={rightPanel}
        bottomHistorySection={bottomHistorySection}
      />

      <TemplateGalleryModal
        open={galleryOpen}
        onOpenChange={setGalleryOpen}
        title="Certificate Template Collection"
        description="12 distinct layouts contrasting formal statutory clarity with ornamental academic achievement."
        items={galleryItems}
        activeKey={state.design.templateKey}
        onSelect={(key) => handleSelectTemplatePreset(key as CertificateTemplateKey)}
      />

      <BrandingAndSignatureDialog
        open={brandingOpen}
        onOpenChange={setBrandingOpen}
        branding={ctx.branding}
        canManageSettings={ctx.permissions.canManageSettings}
        onBrandingUpdated={(nextBranding) =>
          setCtx((prev) => ({ ...prev, branding: nextBranding }))
        }
      />

      <Dialog open={reasonModal !== null} onOpenChange={(o) => !o && setReasonModal(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {reasonModal?.action === "CANCEL" ? (
                <XCircle className="size-4 text-destructive" />
              ) : (
                <RotateCw className="size-4 text-primary" />
              )}
              <span>
                {reasonModal?.action === "CANCEL" ? "Revoke / Cancel Certificate" : "Reissue Corrected Certificate"}
              </span>
            </DialogTitle>
            <DialogDescription>
              Original certificate {reasonModal?.cert.certificateNumber} remains permanently preserved in audit history.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="cert-action-reason">Audit Reason (Min 5 characters)</Label>
            <Input
              id="cert-action-reason"
              value={actionReason}
              onChange={(e) => setActionReason(e.target.value)}
              placeholder="e.g. Correction to spelling of event title"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setReasonModal(null)}>
              Close
            </Button>
            <Button
              type="button"
              variant={reasonModal?.action === "CANCEL" ? "destructive" : "primary"}
              disabled={actionReason.trim().length < 5}
              loading={busyAction === `wf-${reasonModal?.cert.id}`}
              onClick={() =>
                reasonModal &&
                handleWorkflowTransition(reasonModal.cert.id, reasonModal.action, actionReason.trim())
              }
            >
              Confirm {reasonModal?.action === "CANCEL" ? "Revocation" : "Reissue"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
