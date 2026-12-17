"use client";

import "@/styles/student-studio-fonts.css";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";

const subscribeOriginNoop = () => () => {};
import {
  buildIdCardBackScene,
  buildIdCardFrontScene,
  calculatePrintSheetGrid,
  composeA4PrintSheetPreviewScene,
  ID_CARD_TEMPLATE_PRESETS,
  idCardVisibleFields,
  resolveIdCardDesign,
  type DocumentFontPresetKey,
  type IdCardRenderData,
  type IdCardTemplateKey,
  type IdCardVisibleField,
  type PrintSheetOptionsInput,
  type StudentIdCardDesignConfig,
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
} from "@arclivo/ui";
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  Palette,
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
  extractDesignFromSavedIdCardTemplate,
  FONT_PRESET_OPTIONS,
  type IdCardHistoryRecord,
  type StudioContextPayload,
  type StudioStudentRecord,
} from "./types";

const FIELD_LABELS: Record<IdCardVisibleField, string> = {
  photo: "Student Photograph",
  admissionNumber: "Admission / ID #",
  rollNumber: "Roll Number",
  classSection: "Class & Section",
  academicSession: "Academic Session",
  branchName: "Campus / Branch",
  validity: "Card Validity",
  schoolContact: "School Office Contact",
  signature: "Authorized Signature",
  qrCode: "Verification QR Code",
};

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
    triggerBlobDownload(blob, "student-id-card-print.pdf");
    return;
  }
  setTimeout(() => {
    try {
      win.focus();
      win.print();
    } catch {
      // ignore cross-viewer print restriction
    }
  }, 700);
}

export function StudentIdCardStudioClient({
  initialContext,
}: {
  initialContext: StudioContextPayload;
}) {
  const [ctx, setCtx] = useState<StudioContextPayload>(initialContext);
  const [brandingOpen, setBrandingOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);

  // Undo/redo stack for live design customization
  const makeInitialDesign = useCallback(
    () =>
      resolveIdCardDesign(
        { templateKey: "classic-academic" },
        {
          schoolName: initialContext.branding.schoolName,
          primaryColorHex: initialContext.branding.primaryColorHex,
          secondaryColorHex: initialContext.branding.secondaryColorHex,
          accentColorHex: initialContext.branding.accentColorHex,
        },
      ),
    [initialContext.branding],
  );

  const [designHistory, setDesignHistory] = useState<{
    past: StudentIdCardDesignConfig[];
    present: StudentIdCardDesignConfig;
    future: StudentIdCardDesignConfig[];
  }>(() => ({
    past: [],
    present: makeInitialDesign(),
    future: [],
  }));
  const design = designHistory.present;

  const updateDesign = useCallback(
    (updater: Partial<StudentIdCardDesignConfig> | ((prev: StudentIdCardDesignConfig) => StudentIdCardDesignConfig)) => {
      setDesignHistory((prev) => {
        const next =
          typeof updater === "function"
            ? updater(prev.present)
            : {
                ...prev.present,
                ...updater,
                photoConfig: updater.photoConfig
                  ? { ...prev.present.photoConfig, ...updater.photoConfig }
                  : prev.present.photoConfig,
              };
        return {
          past: [...prev.past.slice(-24), prev.present],
          present: next,
          future: [],
        };
      });
    },
    [],
  );

  const undoDesign = () => {
    setDesignHistory((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1]!;
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future],
      };
    });
  };

  const redoDesign = () => {
    setDesignHistory((prev) => {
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
    updateDesign(
      resolveIdCardDesign(
        { templateKey: design.templateKey },
        {
          schoolName: ctx.branding.schoolName,
          primaryColorHex: ctx.branding.primaryColorHex,
          secondaryColorHex: ctx.branding.secondaryColorHex,
          accentColorHex: ctx.branding.accentColorHex,
        },
      ),
    );
  };

  // Student filtering & selection
  const [searchTerm, setSearchTerm] = useState("");
  const [branchFilter, setBranchFilter] = useState("ALL");
  const [classFilter, setClassFilter] = useState("ALL");
  const [sectionFilter, setSectionFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ACTIVE");
  const [photoFilter, setPhotoFilter] = useState<"ALL" | "WITH_PHOTO" | "NO_PHOTO">("ALL");

  const [previewStudentId, setPreviewStudentId] = useState<string>(
    initialContext.students[0]?.id ?? "",
  );
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>(
    initialContext.students[0] ? [initialContext.students[0].id] : [],
  );
  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    initialContext.academicSessions.find((s) => s.isCurrent)?.id ?? "",
  );
  const [validUntil, setValidUntil] = useState<string>(
    `${new Date().getUTCFullYear() + 1}-03-31`,
  );
  const [useSampleData, setUseSampleData] = useState(initialContext.students.length === 0);
  const [previewMode, setPreviewMode] = useState<"FRONT" | "BACK" | "SPLIT" | "PRINT_SHEET">("SPLIT");
  const [photoDataCache, setPhotoDataCache] = useState<Record<string, string>>({});
  const clientOrigin = useSyncExternalStore(
    subscribeOriginNoop,
    () => (typeof window !== "undefined" ? window.location.origin : "https://arclivo.school"),
    () => "https://arclivo.school",
  );

  // Print sheet settings
  const [printSheet, setPrintSheet] = useState<PrintSheetOptionsInput>({
    paperSize: "A4_PORTRAIT",
    marginTopMm: 10,
    marginRightMm: 10,
    marginBottomMm: 10,
    marginLeftMm: 10,
    gapXMm: 6,
    gapYMm: 6,
    bleedMm: 0,
    cropMarks: true,
    sideMode: "FRONT_AND_BACK",
  });
  const [printSheetSide, setPrintSheetSide] = useState<"FRONT" | "BACK">("FRONT");

  // Template saving
  const [customTemplateName, setCustomTemplateName] = useState("");
  const [customTemplateDefault, setCustomTemplateDefault] = useState(false);
  const [selectedSavedTemplateId, setSelectedSavedTemplateId] = useState<string>("");

  // Export & issuance feedback
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    variant: "success" | "error" | "warning" | "info";
    message: string;
  } | null>(null);
  const [bulkReport, setBulkReport] = useState<{
    issuedCount: number;
    failed: Array<{ studentId: string; reason: string }>;
  } | null>(null);

  // History filtering, selection, and reason modal
  const [historySearch, setHistorySearch] = useState("");
  const [historyStatusFilter, setHistoryStatusFilter] = useState("ALL");
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [cardModal, setCardModal] = useState<{
    mode: "REVOKE" | "REISSUE";
    card: IdCardHistoryRecord;
  } | null>(null);
  const [cardActionReason, setCardActionReason] = useState("");

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return ctx.students.filter((stu) => {
      if (branchFilter !== "ALL" && stu.branchId !== branchFilter) return false;
      if (classFilter !== "ALL" && stu.className !== classFilter) return false;
      if (sectionFilter !== "ALL" && stu.sectionName !== sectionFilter) return false;
      if (statusFilter !== "ALL" && stu.lifecycleStatus !== statusFilter) return false;
      if (photoFilter === "WITH_PHOTO" && !stu.hasPhoto) return false;
      if (photoFilter === "NO_PHOTO" && stu.hasPhoto) return false;
      if (!q) return true;
      return (
        stu.fullName.toLowerCase().includes(q) ||
        stu.admissionNumber.toLowerCase().includes(q) ||
        (stu.rollNumber ?? "").toLowerCase().includes(q)
      );
    });
  }, [ctx.students, branchFilter, classFilter, sectionFilter, statusFilter, photoFilter, searchTerm]);

  const activeStudent: StudioStudentRecord | null = useMemo(() => {
    return (
      ctx.students.find((s) => s.id === previewStudentId) ??
      filteredStudents[0] ??
      ctx.students[0] ??
      null
    );
  }, [ctx.students, previewStudentId, filteredStudents]);

  const selectedSessionName = useMemo(() => {
    const found = ctx.academicSessions.find((s) => s.id === selectedSessionId);
    return found?.name ?? activeStudent?.academicSessionName ?? "2026-2027";
  }, [ctx.academicSessions, selectedSessionId, activeStudent]);

  useEffect(() => {
    const candidates: Array<{ id: string; photoAssetId: string }> = [];
    if (activeStudent?.hasPhoto && activeStudent.photoAssetId) {
      candidates.push({ id: activeStudent.id, photoAssetId: activeStudent.photoAssetId });
    }
    for (const s of ctx.students) {
      if (selectedStudentIds.includes(s.id) && s.hasPhoto && s.photoAssetId) {
        candidates.push({ id: s.id, photoAssetId: s.photoAssetId });
      }
      if (candidates.length >= 10) break;
    }
    const missing = candidates
      .map((c) => `/api/v1/school/students/${c.id}/files/${c.photoAssetId}`)
      .filter((url) => !photoDataCache[url]);
    if (missing.length === 0) return;

    let cancelled = false;
    for (const rawUrl of missing) {
      fetch(rawUrl, { credentials: "same-origin" })
        .then((r) => (r.ok ? r.blob() : null))
        .then((blob) => {
          if (!blob || cancelled) return;
          const reader = new FileReader();
          reader.onload = () => {
            if (!cancelled && typeof reader.result === "string") {
              setPhotoDataCache((prev) =>
                prev[rawUrl] ? prev : { ...prev, [rawUrl]: reader.result as string },
              );
            }
          };
          reader.readAsDataURL(blob);
        })
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
    };
  }, [activeStudent?.id, activeStudent?.hasPhoto, activeStudent?.photoAssetId, ctx.students, selectedStudentIds, photoDataCache]);

  const buildPreviewRenderData = useCallback(
    (stu: StudioStudentRecord | null, forceSample: boolean): IdCardRenderData => {
      const today = new Date().toISOString().slice(0, 10);
      if (forceSample || !stu) {
        return {
          cardNumber: "SAMPLE-PREVIEW",
          studentName: "Aarav Sharma · आर्यन शर्मा",
          admissionNumber: "SPS-2026-0101",
          rollNumber: "14",
          className: "Grade 10",
          sectionName: "A",
          classSection: "Grade 10 - A",
          academicSessionName: selectedSessionName,
          branchName: ctx.branches[0]?.name ?? "Main Campus",
          schoolName: ctx.branding.schoolName,
          schoolCode: ctx.branding.schoolCode,
          schoolAddress: ctx.branding.address,
          schoolPhone: ctx.branding.phone,
          schoolEmail: ctx.branding.email,
          schoolLogoSrc: ctx.branding.logoDataUri,
          studentPhotoSrc: null,
          signatureImageSrc: ctx.branding.signatureDataUri,
          signatoryName: ctx.branding.signatoryName,
          signatoryTitle: ctx.branding.signatoryTitle,
          qrVerifyUrl: "https://arclivo.school/verify/id-card?sample=1",
          qrShortCode: "SAMPLE-QR",
          issuedAt: today,
          expiresAt: validUntil || null,
          isDraftSample: true,
        };
      }
      return {
        cardNumber: stu.latestIdCardNumber ?? "DRAFT-PREVIEW",
        studentName: stu.fullName,
        admissionNumber: stu.admissionNumber,
        rollNumber: stu.rollNumber,
        className: stu.className,
        sectionName: stu.sectionName,
        classSection: stu.className
          ? `${stu.className}${stu.sectionName ? ` - ${stu.sectionName}` : ""}`
          : null,
        academicSessionName: selectedSessionName || stu.academicSessionName,
        branchName: stu.branchName,
        schoolName: ctx.branding.schoolName,
        schoolCode: ctx.branding.schoolCode,
        schoolAddress: ctx.branding.address,
        schoolPhone: ctx.branding.phone,
        schoolEmail: ctx.branding.email,
        schoolLogoSrc: ctx.branding.logoDataUri,
        studentPhotoSrc:
          stu.hasPhoto && stu.photoAssetId
            ? photoDataCache[`/api/v1/school/students/${stu.id}/files/${stu.photoAssetId}`] ??
              `/api/v1/school/students/${stu.id}/files/${stu.photoAssetId}`
            : null,
        signatureImageSrc: ctx.branding.signatureDataUri,
        signatoryName: ctx.branding.signatoryName,
        signatoryTitle: ctx.branding.signatoryTitle,
        qrVerifyUrl: `${clientOrigin}/verify/id-card?sample=1`,
        qrShortCode: stu.latestIdCardNumber ?? "PREVIEW",
        issuedAt: today,
        expiresAt: validUntil || null,
        isDraftSample: true,
      };
    },
    [ctx.branding, ctx.branches, selectedSessionName, validUntil, clientOrigin, photoDataCache],
  );

  const previewData = useMemo(
    () => buildPreviewRenderData(activeStudent, useSampleData),
    [buildPreviewRenderData, activeStudent, useSampleData],
  );

  const frontScene = useMemo(() => buildIdCardFrontScene(previewData, design), [previewData, design]);
  const backScene = useMemo(() => buildIdCardBackScene(previewData, design), [previewData, design]);

  const printSheetGrid = useMemo(
    () => calculatePrintSheetGrid(design.widthMm, design.heightMm, printSheet),
    [design.widthMm, design.heightMm, printSheet],
  );

  const printSheetPreview = useMemo(() => {
    const selectedPool = ctx.students.filter((s) => selectedStudentIds.includes(s.id));
    const sourceStudents =
      selectedPool.length > 0 ? selectedPool : activeStudent ? [activeStudent] : [null];
    const pairs = sourceStudents.map((stu) => {
      const data = buildPreviewRenderData(stu, useSampleData || !stu);
      return {
        front: buildIdCardFrontScene(data, design),
        back: buildIdCardBackScene(data, design),
      };
    });
    return composeA4PrintSheetPreviewScene(pairs, printSheet, printSheetSide);
  }, [
    ctx.students,
    selectedStudentIds,
    activeStudent,
    buildPreviewRenderData,
    useSampleData,
    design,
    printSheet,
    printSheetSide,
  ]);

  const activeStageScenes = useMemo(() => {
    if (previewMode === "PRINT_SHEET") {
      return { primary: printSheetPreview.scene, secondary: null };
    }
    if (previewMode === "FRONT") {
      return { primary: frontScene, secondary: null };
    }
    if (previewMode === "BACK") {
      return { primary: backScene, secondary: null };
    }
    return {
      primary: design.sides === "BACK_ONLY" ? backScene : frontScene,
      secondary: design.sides === "FRONT_AND_BACK" ? backScene : null,
    };
  }, [previewMode, printSheetPreview.scene, frontScene, backScene, design.sides]);

  const galleryItems: TemplateGalleryCardItem[] = useMemo(() => {
    return ID_CARD_TEMPLATE_PRESETS.map((preset) => {
      const tplDesign = resolveIdCardDesign(
        {
          templateKey: preset.key,
          visibleFields: design.visibleFields,
        },
        {
          schoolName: ctx.branding.schoolName,
          primaryColorHex: ctx.branding.primaryColorHex,
          secondaryColorHex: ctx.branding.secondaryColorHex,
          accentColorHex: ctx.branding.accentColorHex,
        },
      );
      return {
        key: preset.key,
        name: preset.name,
        subtitle: preset.tagline,
        category: preset.category,
        orientationLabel: preset.defaultOrientation,
        dimensionsLabel: `${tplDesign.widthMm} × ${tplDesign.heightMm} mm`,
        scene: buildIdCardFrontScene(previewData, tplDesign),
      };
    });
  }, [ctx.branding, design.visibleFields, previewData]);

  const refreshContext = async () => {
    try {
      const res = await fetch("/api/v1/school/students/documents/context?mode=id-cards", {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json.data) {
        setCtx(json.data);
      }
    } catch {
      // ignore transient refresh failure
    }
  };

  const applyTemplatePreset = (key: IdCardTemplateKey) => {
    const resolved = resolveIdCardDesign(
      { templateKey: key },
      {
        schoolName: ctx.branding.schoolName,
        primaryColorHex: ctx.branding.primaryColorHex,
        secondaryColorHex: ctx.branding.secondaryColorHex,
        accentColorHex: ctx.branding.accentColorHex,
      },
    );
    updateDesign(resolved);
    setSelectedSavedTemplateId("");
    setFeedback({ variant: "info", message: `Switched template to "${ID_CARD_TEMPLATE_PRESETS.find((p) => p.key === key)?.name ?? key}".` });
  };

  const applySavedCustomTemplate = (id: string) => {
    setSelectedSavedTemplateId(id);
    const tpl = ctx.idCardTemplates.find((t) => t.id === id);
    if (!tpl) return;
    const partial = extractDesignFromSavedIdCardTemplate(tpl);
    updateDesign(
      resolveIdCardDesign(partial, {
        schoolName: ctx.branding.schoolName,
        primaryColorHex: ctx.branding.primaryColorHex,
        secondaryColorHex: ctx.branding.secondaryColorHex,
        accentColorHex: ctx.branding.accentColorHex,
      }),
    );
    setFeedback({ variant: "info", message: `Loaded school template "${tpl.name}" (v${tpl.version}).` });
  };

  const handleSaveCustomTemplate = async () => {
    if (!customTemplateName.trim()) {
      setFeedback({ variant: "warning", message: "Enter a template name before saving." });
      return;
    }
    setBusyAction("save-template");
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/school/students/id-cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SAVE_TEMPLATE",
          name: customTemplateName.trim(),
          orientation: design.orientation,
          primaryColorHex: design.primaryColorHex,
          accentColorHex: design.accentColorHex,
          headerText: design.headerText,
          footerText: design.footerText,
          visibleFields: design.visibleFields,
          includeQrCode: design.includeQrCode,
          isDefault: customTemplateDefault,
          design,
        }),
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        setFeedback({ variant: "error", message: json?.error?.message ?? "Could not save custom template." });
        return;
      }
      setCustomTemplateName("");
      await refreshContext();
      setFeedback({
        variant: "success",
        message: `Saved reusable school ID card template "${json.data.name}".`,
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSampleDownload = async (
    format: "PDF" | "PNG_FRONT" | "PNG_BACK" | "ZIP",
    opts?: { usePrintSheet?: boolean; printAction?: boolean },
  ) => {
    setBusyAction(`sample-${format}`);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/school/students/id-cards/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SAMPLE",
          studentId: activeStudent?.id,
          academicSessionId: selectedSessionId || undefined,
          format,
          usePrintSheet: Boolean(opts?.usePrintSheet),
          design,
          printSheet,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setFeedback({ variant: "error", message: err?.error?.message ?? "Sample export failed." });
        return;
      }
      const blob = await res.blob();
      if (opts?.printAction) {
        openBlobPrintDialog(blob);
      } else {
        const ext = format === "ZIP" ? "zip" : format === "PDF" ? "pdf" : "png";
        triggerBlobDownload(blob, `sample-id-card-${design.templateKey}.${ext}`);
      }
      setFeedback({
        variant: "success",
        message: `Generated ${format.replace("_", " ")} sample preview cleanly (no official sequence consumed).`,
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleOfficialIssue = async (
    exportFormat: "NONE" | "PDF_INDIVIDUAL" | "PDF_A4_SHEET" | "ZIP_BUNDLE" | "PNG_FRONT",
  ) => {
    if (selectedStudentIds.length === 0) {
      setFeedback({ variant: "warning", message: "Select at least one student to issue official ID cards." });
      return;
    }
    setBusyAction(`issue-${exportFormat}`);
    setFeedback(null);
    setBulkReport(null);
    try {
      const res = await fetch("/api/v1/school/students/id-cards/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ISSUE",
          returnEnvelope: true,
          studentIds: selectedStudentIds,
          templateId: selectedSavedTemplateId || undefined,
          academicSessionId: selectedSessionId || undefined,
          validUntil: validUntil || undefined,
          design,
          printSheet,
          exportFormat,
        }),
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        setFeedback({ variant: "error", message: json?.error?.message ?? "Official ID card issuance failed." });
        return;
      }
      const data = json.data as {
        issued: Array<{ cardId: string; cardNumber: string; studentName: string }>;
        failed: Array<{ studentId: string; reason: string }>;
        artifact: { fileName: string; mimeType: string; base64: string } | null;
      };
      if (data.artifact) {
        const bytes = Uint8Array.from(atob(data.artifact.base64), (c) => c.charCodeAt(0));
        triggerBlobDownload(
          new Blob([bytes], { type: data.artifact.mimeType }),
          data.artifact.fileName,
        );
      }
      setBulkReport({ issuedCount: data.issued.length, failed: data.failed });
      setFeedback({
        variant: data.failed.length > 0 ? "warning" : "success",
        message: `Issued ${data.issued.length} official ID card(s)${data.failed.length > 0 ? ` (${data.failed.length} failed — see details below)` : ""}.`,
      });
      await refreshContext();
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportExistingCards = async (
    cardIds: string[],
    format: "PDF_INDIVIDUAL" | "PDF_A4_SHEET" | "ZIP_BUNDLE" | "PNG_FRONT" | "PNG_BACK",
  ) => {
    if (cardIds.length === 0) return;
    setBusyAction(`reprint-${format}`);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/school/students/id-cards/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "EXPORT_EXISTING",
          cardIds,
          format,
          printSheet,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setFeedback({ variant: "error", message: err?.error?.message ?? "Export failed." });
        return;
      }
      const blob = await res.blob();
      const ext = format === "ZIP_BUNDLE" ? "zip" : format.startsWith("PNG") ? "png" : "pdf";
      triggerBlobDownload(blob, `id-cards-reprint-${cardIds.length}.${ext}`);
      setFeedback({ variant: "success", message: `Exported ${cardIds.length} issued ID card(s).` });
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmCardAction = async () => {
    if (!cardModal || !cardActionReason.trim()) return;
    setBusyAction("card-modal");
    setFeedback(null);
    try {
      if (cardModal.mode === "REVOKE") {
        const res = await fetch(`/api/v1/school/students/${cardModal.card.studentId}/id-card`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "REVOKE",
            cardId: cardModal.card.id,
            reason: cardActionReason.trim(),
          }),
        });
        const json = await res.json();
        if (!res.ok || json.error) {
          setFeedback({ variant: "error", message: json?.error?.message ?? "Failed to revoke ID card." });
          return;
        }
        setFeedback({ variant: "success", message: `Revoked ID card ${cardModal.card.cardNumber}.` });
      } else {
        const res = await fetch("/api/v1/school/students/id-cards/export", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "ISSUE",
            returnEnvelope: true,
            studentIds: [cardModal.card.studentId],
            reissueCardId: cardModal.card.id,
            reissueReason: cardActionReason.trim(),
            academicSessionId: selectedSessionId || undefined,
            validUntil: validUntil || undefined,
            design,
            exportFormat: "PDF_INDIVIDUAL",
          }),
        });
        const json = await res.json();
        if (!res.ok || json.error) {
          setFeedback({ variant: "error", message: json?.error?.message ?? "Failed to reissue ID card." });
          return;
        }
        setFeedback({ variant: "success", message: `Replaced and issued new ID card for ${cardModal.card.studentName}.` });
      }
      setCardModal(null);
      setCardActionReason("");
      await refreshContext();
    } finally {
      setBusyAction(null);
    }
  };

  const toggleVisibleField = (field: IdCardVisibleField, checked: boolean) => {
    updateDesign((prev) => {
      const next = checked
        ? [...new Set([...prev.visibleFields, field])]
        : prev.visibleFields.filter((f) => f !== field);
      return {
        ...prev,
        visibleFields: next.length > 0 ? next : [field],
        includeQrCode: field === "qrCode" ? checked : prev.includeQrCode,
      };
    });
  };

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return ctx.idCardHistory.filter((item) => {
      if (historyStatusFilter !== "ALL" && item.status !== historyStatusFilter) return false;
      if (!q) return true;
      return (
        item.cardNumber.toLowerCase().includes(q) ||
        item.studentName.toLowerCase().includes(q) ||
        item.admissionNumber.toLowerCase().includes(q) ||
        item.qrReferenceCode.toLowerCase().includes(q)
      );
    });
  }, [ctx.idCardHistory, historySearch, historyStatusFilter]);

  const missingDataWarnings = useMemo(() => {
    const list: string[] = [];
    if (!ctx.branding.hasLogo) list.push("School logo not found (using vector crest)");
    if (!ctx.branding.hasSignature) list.push("Principal signature image not uploaded");
    if (!useSampleData && activeStudent && !activeStudent.hasPhoto) {
      list.push(`No photograph for ${activeStudent.fullName} (showing neutral placeholder)`);
    }
    if (!printSheetGrid.fitsOnPaper) {
      list.push("Custom dimensions exceed selected A4 paper usable area");
    }
    return list;
  }, [ctx.branding, useSampleData, activeStudent, printSheetGrid.fitsOnPaper]);

  const leftPanel = (
    <div className="space-y-4 text-xs">
      {/* Template Selector */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-xs font-semibold">Template Collection (10)</Label>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setGalleryOpen(true)}
            className="h-7 gap-1 px-2 text-[11px]"
          >
            <LayoutGrid className="size-3" />
            <span>Gallery</span>
          </Button>
        </div>
        <select
          aria-label="ID card template preset"
          value={design.templateKey}
          onChange={(e) => applyTemplatePreset(e.target.value as IdCardTemplateKey)}
          className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
        >
          {ID_CARD_TEMPLATE_PRESETS.map((preset) => (
            <option key={preset.key} value={preset.key}>
              {preset.name} ({preset.defaultOrientation})
            </option>
          ))}
        </select>

        {ctx.idCardTemplates.length > 0 ? (
          <div className="space-y-1 pt-1">
            <Label className="text-[11px] text-muted-foreground">Saved School Templates</Label>
            <select
              aria-label="Saved custom ID card templates"
              value={selectedSavedTemplateId}
              onChange={(e) => applySavedCustomTemplate(e.target.value)}
              className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs text-foreground"
            >
              <option value="">— Preset Default —</option>
              {ctx.idCardTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} (v{t.version}{t.isDefault ? " · Default" : ""})
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      {/* Sides, Orientation & Academic Session */}
      <div className="grid grid-cols-2 gap-2 border-t border-border pt-3">
        <div className="space-y-1">
          <Label className="text-[11px]">Sides</Label>
          <select
            aria-label="Card sides"
            value={design.sides}
            onChange={(e) =>
              updateDesign({
                sides: e.target.value as StudentIdCardDesignConfig["sides"],
              })
            }
            className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
          >
            <option value="FRONT_AND_BACK">Front & Back</option>
            <option value="FRONT_ONLY">Front Only</option>
            <option value="BACK_ONLY">Back Only</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label className="text-[11px]">Orientation</Label>
          <select
            aria-label="Card orientation"
            value={design.orientation}
            onChange={(e) => {
              const orient = e.target.value === "LANDSCAPE" ? "LANDSCAPE" : "PORTRAIT";
              updateDesign({
                orientation: orient,
                widthMm: orient === "LANDSCAPE" ? 85.6 : 53.98,
                heightMm: orient === "LANDSCAPE" ? 53.98 : 85.6,
              });
            }}
            className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
          >
            <option value="PORTRAIT">Portrait (53.98×85.60)</option>
            <option value="LANDSCAPE">Landscape (85.60×53.98)</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label className="text-[11px]">Academic Session</Label>
          <select
            aria-label="Academic session"
            value={selectedSessionId}
            onChange={(e) => setSelectedSessionId(e.target.value)}
            className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
          >
            {ctx.academicSessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}{s.isCurrent ? " (Current)" : ""}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label className="text-[11px]">Valid Until</Label>
          <Input
            type="date"
            value={validUntil}
            onChange={(e) => setValidUntil(e.target.value)}
            className="h-8 text-xs"
          />
        </div>
      </div>

      {/* Student Selection & Filters */}
      <div className="space-y-2 border-t border-border pt-3">
        <div className="flex items-center justify-between">
          <Label className="flex items-center gap-1.5 text-xs font-semibold">
            <Users className="size-3.5 text-primary" />
            <span>Students ({filteredStudents.length})</span>
          </Label>
          <Badge variant="info" className="text-[10px]">
            {selectedStudentIds.length} Selected
          </Badge>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-muted-foreground" />
          <Input
            data-testid="student-search-input"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Name, admission #, roll #..."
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
            aria-label="Filter by photo"
            value={photoFilter}
            onChange={(e) => setPhotoFilter(e.target.value as "ALL" | "WITH_PHOTO" | "NO_PHOTO")}
            className="h-8 rounded-md border border-border bg-background px-2 text-[11px]"
          >
            <option value="ALL">All Photos</option>
            <option value="WITH_PHOTO">With Photo</option>
            <option value="NO_PHOTO">Missing Photo</option>
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="col-span-2 h-8 rounded-md border border-border bg-background px-2 text-[11px]"
          >
            <option value="ACTIVE">Active Students Only</option>
            <option value="ALL">All Lifecycle Statuses</option>
            <option value="INACTIVE">Inactive</option>
            <option value="GRADUATED">Graduated</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              setSelectedStudentIds(filteredStudents.slice(0, 100).map((s) => s.id))
            }
            className="h-7 flex-1 text-[11px]"
          >
            Select Filtered ({Math.min(100, filteredStudents.length)})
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

        <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-border p-1.5">
          {filteredStudents.length === 0 ? (
            <div className="p-3 text-center text-[11px] text-muted-foreground">
              No students match your current filter.
            </div>
          ) : (
            filteredStudents.slice(0, 600).map((stu) => {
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
                    isPreview
                      ? "bg-primary/10 ring-1 ring-primary/40"
                      : "hover:bg-muted/60"
                  }`}
                >
                  <Checkbox
                    checked={checked}
                    onClick={(e) => e.stopPropagation()}
                    onCheckedChange={(val) => {
                      setSelectedStudentIds((prev) =>
                        val
                          ? [...new Set([...prev, stu.id])].slice(0, 100)
                          : prev.filter((id) => id !== stu.id),
                      );
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-foreground">{stu.fullName}</div>
                    <div className="truncate text-[10px] text-muted-foreground">
                      {stu.admissionNumber}
                      {stu.className ? ` · ${stu.className}${stu.sectionName ? `-${stu.sectionName}` : ""}` : ""}
                    </div>
                  </div>
                  <span
                    title={stu.hasPhoto ? "Photo uploaded" : "Missing photograph"}
                    className={`size-2 shrink-0 rounded-full ${
                      stu.hasPhoto ? "bg-emerald-500" : "bg-amber-400"
                    }`}
                  />
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Visible Fields Controls */}
      <div className="space-y-1.5 border-t border-border pt-3">
        <Label className="text-xs font-semibold">Approved Card Fields</Label>
        <p className="text-[10px] text-muted-foreground">
          Privacy guard excludes Aadhaar, medical info, and private phone numbers automatically.
        </p>
        <div className="grid grid-cols-1 gap-1 pt-1">
          {idCardVisibleFields.map((field) => (
            <label
              key={field}
              className="flex cursor-pointer items-center justify-between rounded px-1.5 py-1 hover:bg-muted/40"
            >
              <span className="text-[11px] text-foreground">{FIELD_LABELS[field]}</span>
              <Switch
                checked={design.visibleFields.includes(field)}
                onCheckedChange={(val) => toggleVisibleField(field, val)}
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );

  const rightPanel = (
    <Tabs defaultValue="style" className="w-full text-xs">
      <TabsList className="grid w-full grid-cols-3">
        <TabsTrigger value="style" className="gap-1 text-[11px]">
          <Palette className="size-3" /> Style
        </TabsTrigger>
        <TabsTrigger value="photo" className="gap-1 text-[11px]">
          <ImageIcon className="size-3" /> Photo/QR
        </TabsTrigger>
        <TabsTrigger value="sheet" className="gap-1 text-[11px]">
          <Printer className="size-3" /> Sheet
        </TabsTrigger>
      </TabsList>

      {/* STYLE TAB */}
      <TabsContent value="style" className="mt-3 space-y-3">
        <div className="flex items-center justify-between rounded-lg border border-border bg-muted/20 p-2">
          <div>
            <div className="font-semibold text-foreground">{ctx.branding.schoolName}</div>
            <div className="text-[10px] text-muted-foreground">
              {ctx.branding.hasLogo ? "Logo linked" : "Vector crest"} ·{" "}
              {ctx.branding.hasSignature ? "Signature ready" : "Unsigned"}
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
            ["Accent", "accentColorHex"],
            ["Background", "backgroundColorHex"],
            ["Text", "textColorHex"],
            ["Muted Text", "mutedTextColorHex"],
          ].map(([label, key]) => {
            const k = key as keyof Pick<
              StudentIdCardDesignConfig,
              | "primaryColorHex"
              | "secondaryColorHex"
              | "accentColorHex"
              | "backgroundColorHex"
              | "textColorHex"
              | "mutedTextColorHex"
            >;
            return (
              <div key={key} className="space-y-1">
                <Label className="text-[11px]">{label}</Label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={design[k]}
                    onChange={(e) => updateDesign({ [k]: e.target.value })}
                    className="h-7 w-7 cursor-pointer rounded border border-border bg-transparent p-0"
                  />
                  <Input
                    value={design[k]}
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
          <Label className="text-[11px] font-semibold">Typography</Label>
          <select
            aria-label="Font family"
            value={design.fontFamily}
            onChange={(e) =>
              updateDesign({ fontFamily: e.target.value as DocumentFontPresetKey })
            }
            className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
          >
            {FONT_PRESET_OPTIONS.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label} — {f.subtitle}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-[11px]">Font Weight</Label>
              <select
                aria-label="Font weight"
                value={design.fontWeight}
                onChange={(e) =>
                  updateDesign({ fontWeight: e.target.value as "400" | "600" | "700" })
                }
                className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
              >
                <option value="400">Regular (400)</option>
                <option value="600">SemiBold (600)</option>
                <option value="700">Bold (700)</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Text Alignment</Label>
              <select
                aria-label="Text alignment"
                value={design.textAlign}
                onChange={(e) =>
                  updateDesign({ textAlign: e.target.value as "left" | "center" | "right" })
                }
                className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span>Font Scale</span>
              <span className="font-mono">{design.fontScale.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.8}
              max={1.25}
              step={0.05}
              value={design.fontScale}
              onChange={(e) => updateDesign({ fontScale: Number(e.target.value) })}
              className="w-full accent-primary"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span>Spacing Scale</span>
              <span className="font-mono">{design.spacingScale.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.85}
              max={1.25}
              step={0.05}
              value={design.spacingScale}
              onChange={(e) => updateDesign({ spacingScale: Number(e.target.value) })}
              className="w-full accent-primary"
            />
          </div>
        </div>

        <div className="space-y-2 border-t border-border pt-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-[11px]">Border Style</Label>
              <select
                aria-label="Border style"
                value={design.borderStyle}
                onChange={(e) =>
                  updateDesign({
                    borderStyle: e.target.value as StudentIdCardDesignConfig["borderStyle"],
                  })
                }
                className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
              >
                <option value="rounded">Rounded Subtle</option>
                <option value="thin">Thin Outline</option>
                <option value="double">Double Academic</option>
                <option value="accent-bar">Left Accent Spine</option>
                <option value="none">Borderless Bleed</option>
              </select>
            </div>
            <div className="flex items-end pb-1">
              <label className="flex cursor-pointer items-center gap-2 text-[11px]">
                <Switch
                  checked={design.decorativeShapes}
                  onCheckedChange={(v) => updateDesign({ decorativeShapes: v })}
                />
                <span>Vectors & Accents</span>
              </label>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-[11px]">Header Subtitle</Label>
            <Input
              value={design.headerText}
              onChange={(e) => updateDesign({ headerText: e.target.value })}
              className="h-8 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Back Side Instructions</Label>
            <Input
              value={design.backInstructions}
              onChange={(e) => updateDesign({ backInstructions: e.target.value })}
              className="h-8 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Validity Footer Label</Label>
            <Input
              value={design.validityLabel}
              onChange={(e) => updateDesign({ validityLabel: e.target.value })}
              className="h-8 text-xs"
            />
          </div>
        </div>
      </TabsContent>

      {/* PHOTO & QR TAB */}
      <TabsContent value="photo" className="mt-3 space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="text-[11px]">Photo Frame Shape</Label>
            <select
              aria-label="Photo shape"
              value={design.photoConfig.shape}
              onChange={(e) =>
                updateDesign({
                  photoConfig: {
                    ...design.photoConfig,
                    shape: e.target.value as StudentIdCardDesignConfig["photoConfig"]["shape"],
                  },
                })
              }
              className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="rounded">Rounded Rect</option>
              <option value="circle">Circular</option>
              <option value="square">Square</option>
              <option value="rect">Portrait Rect</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Photo Placement</Label>
            <select
              aria-label="Photo position"
              value={design.photoConfig.position}
              onChange={(e) =>
                updateDesign({
                  photoConfig: {
                    ...design.photoConfig,
                    position: e.target.value as "left" | "center" | "right",
                  },
                })
              }
              className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span>Photo Crop Zoom</span>
            <span className="font-mono">{design.photoConfig.zoom.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            min={1}
            max={2.2}
            step={0.05}
            value={design.photoConfig.zoom}
            onChange={(e) =>
              updateDesign({
                photoConfig: { ...design.photoConfig, zoom: Number(e.target.value) },
              })
            }
            className="w-full accent-primary"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span>Crop Pan X</span>
              <span className="font-mono">{Math.round(design.photoConfig.offsetX * 100)}%</span>
            </div>
            <input
              type="range"
              min={-0.35}
              max={0.35}
              step={0.02}
              value={design.photoConfig.offsetX}
              onChange={(e) =>
                updateDesign({
                  photoConfig: { ...design.photoConfig, offsetX: Number(e.target.value) },
                })
              }
              className="w-full accent-primary"
            />
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span>Crop Pan Y</span>
              <span className="font-mono">{Math.round(design.photoConfig.offsetY * 100)}%</span>
            </div>
            <input
              type="range"
              min={-0.35}
              max={0.35}
              step={0.02}
              value={design.photoConfig.offsetY}
              onChange={(e) =>
                updateDesign({
                  photoConfig: { ...design.photoConfig, offsetY: Number(e.target.value) },
                })
              }
              className="w-full accent-primary"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-border pt-3">
          <div className="space-y-1">
            <Label className="text-[11px]">Logo Placement</Label>
            <select
              aria-label="Logo placement"
              value={design.logoPosition}
              onChange={(e) =>
                updateDesign({
                  logoPosition: e.target.value as StudentIdCardDesignConfig["logoPosition"],
                })
              }
              className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="top-left">Top Left</option>
              <option value="top-center">Top Center</option>
              <option value="top-right">Top Right</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">QR Placement</Label>
            <select
              aria-label="QR placement"
              value={design.qrPosition}
              onChange={(e) =>
                updateDesign({
                  qrPosition: e.target.value as StudentIdCardDesignConfig["qrPosition"],
                })
              }
              className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="back-bottom-right">Back Bottom Right</option>
              <option value="back-center">Back Center</option>
              <option value="back-top-right">Back Top Right</option>
              <option value="front-bottom-right">Front Corner</option>
            </select>
          </div>
          <div className="col-span-2 space-y-1">
            <Label className="text-[11px]">Signature Placement</Label>
            <select
              aria-label="Signature placement"
              value={design.signaturePosition}
              onChange={(e) =>
                updateDesign({
                  signaturePosition: e.target.value as StudentIdCardDesignConfig["signaturePosition"],
                })
              }
              className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="back-bottom-right">Back Bottom Right</option>
              <option value="back-bottom-left">Back Bottom Left</option>
              <option value="bottom-right">Front Bottom Right</option>
              <option value="bottom-left">Front Bottom Left</option>
            </select>
          </div>
        </div>

        <div className="space-y-2 border-t border-border pt-3">
          <Label className="text-[11px] font-semibold">Custom Physical Dimensions (mm)</Label>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-[10px]">Width (mm)</Label>
              <Input
                type="number"
                step={0.1}
                min={45}
                max={140}
                value={design.widthMm}
                onChange={(e) => updateDesign({ widthMm: Math.max(45, Math.min(140, Number(e.target.value) || 53.98)) })}
                className="h-8 font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px]">Height (mm)</Label>
              <Input
                type="number"
                step={0.1}
                min={45}
                max={140}
                value={design.heightMm}
                onChange={(e) => updateDesign({ heightMm: Math.max(45, Math.min(140, Number(e.target.value) || 85.6)) })}
                className="h-8 font-mono text-xs"
              />
            </div>
          </div>
        </div>
      </TabsContent>

      {/* PRINT SHEET & SAVE TAB */}
      <TabsContent value="sheet" className="mt-3 space-y-3">
        <div className="rounded-lg border border-border bg-muted/20 p-2.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-foreground">A4 Print Sheet Layout</span>
            <Badge variant={printSheetGrid.fitsOnPaper ? "success" : "destructive"} className="text-[10px]">
              {printSheetGrid.cols}×{printSheetGrid.rows} = {printSheetGrid.cardsPerSheet}/sheet
            </Badge>
          </div>
          <p className="mt-1 text-[10px] text-muted-foreground">
            Cards remain locked at exact {design.widthMm}×{design.heightMm} mm without scaling down. Back pages mirror columns for long-edge duplex alignment.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="text-[11px]">Paper Orientation</Label>
            <select
              aria-label="A4 Paper orientation"
              value={printSheet.paperSize}
              onChange={(e) =>
                setPrintSheet((p) => ({
                  ...p,
                  paperSize: e.target.value as PrintSheetOptionsInput["paperSize"],
                }))
              }
              className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="A4_PORTRAIT">A4 Portrait (210×297)</option>
              <option value="A4_LANDSCAPE">A4 Landscape (297×210)</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Duplex Sides</Label>
            <select
              aria-label="Print sheet side mode"
              value={printSheet.sideMode}
              onChange={(e) =>
                setPrintSheet((p) => ({
                  ...p,
                  sideMode: e.target.value as PrintSheetOptionsInput["sideMode"],
                }))
              }
              className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="FRONT_AND_BACK">Front + Mirrored Back</option>
              <option value="FRONT">Front Only</option>
              <option value="BACK">Back Only</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Top/Bottom Margin (mm)</Label>
            <Input
              type="number"
              min={4}
              max={30}
              value={printSheet.marginTopMm}
              onChange={(e) => {
                const v = Math.max(4, Math.min(30, Number(e.target.value) || 10));
                setPrintSheet((p) => ({ ...p, marginTopMm: v, marginBottomMm: v }));
              }}
              className="h-8 font-mono text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Left/Right Margin (mm)</Label>
            <Input
              type="number"
              min={4}
              max={30}
              value={printSheet.marginLeftMm}
              onChange={(e) => {
                const v = Math.max(4, Math.min(30, Number(e.target.value) || 10));
                setPrintSheet((p) => ({ ...p, marginLeftMm: v, marginRightMm: v }));
              }}
              className="h-8 font-mono text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Card Gap X / Y (mm)</Label>
            <Input
              type="number"
              min={0}
              max={20}
              value={printSheet.gapXMm}
              onChange={(e) => {
                const v = Math.max(0, Math.min(20, Number(e.target.value) || 0));
                setPrintSheet((p) => ({ ...p, gapXMm: v, gapYMm: v }));
              }}
              className="h-8 font-mono text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Bleed (mm)</Label>
            <Input
              type="number"
              min={0}
              max={4}
              step={0.5}
              value={printSheet.bleedMm}
              onChange={(e) =>
                setPrintSheet((p) => ({ ...p, bleedMm: Math.max(0, Math.min(4, Number(e.target.value) || 0)) }))
              }
              className="h-8 font-mono text-xs"
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded border border-border px-2.5 py-2">
          <span className="text-[11px] font-medium">Render Printer Crop Marks</span>
          <Switch
            checked={printSheet.cropMarks}
            onCheckedChange={(v) => setPrintSheet((p) => ({ ...p, cropMarks: v }))}
          />
        </label>

        {ctx.permissions.canManageSettings ? (
          <div className="space-y-2 border-t border-border pt-3">
            <Label className="text-[11px] font-semibold">Save Custom School Template</Label>
            <Input
              value={customTemplateName}
              onChange={(e) => setCustomTemplateName(e.target.value)}
              placeholder="e.g. Sunrise Official Navy CR80"
              className="h-8 text-xs"
            />
            <label className="flex cursor-pointer items-center gap-2 text-[11px]">
              <Checkbox
                checked={customTemplateDefault}
                onCheckedChange={(v) => setCustomTemplateDefault(Boolean(v))}
              />
              <span>Set as school default template</span>
            </label>
            <Button
              type="button"
              size="sm"
              loading={busyAction === "save-template"}
              onClick={handleSaveCustomTemplate}
              className="w-full gap-1.5 text-xs"
            >
              <Save className="size-3.5" /> Save Custom Template
            </Button>
          </div>
        ) : null}
      </TabsContent>
    </Tabs>
  );

  const centerStage = (
    <div className="flex h-full flex-col gap-3">
      {feedback ? (
        <InlineAlert variant={feedback.variant} message={feedback.message} />
      ) : null}

      {bulkReport ? (
        <div className="rounded-xl border border-border bg-card p-3 text-xs">
          <div className="flex items-center justify-between font-semibold">
            <span>Bulk Issuance Summary</span>
            <span>
              Succeeded: {bulkReport.issuedCount} · Failed: {bulkReport.failed.length}
            </span>
          </div>
          {bulkReport.failed.length > 0 ? (
            <ul className="mt-2 list-disc space-y-1 pl-4 text-destructive">
              {bulkReport.failed.map((f, idx) => (
                <li key={idx}>
                  {f.studentId}: {f.reason}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {busyAction?.startsWith("issue") ? (
        <div className="space-y-1.5 rounded-xl border border-border bg-card p-3">
          <div className="flex justify-between text-xs font-medium">
            <span>Generating high-resolution CR80 PDFs & 300-DPI PNGs in bounded batches...</span>
            <span>{selectedStudentIds.length} students</span>
          </div>
          <Progress value={68} />
        </div>
      ) : null}

      <div className="flex-1">
        <DocumentPreviewCanvas
          scene={activeStageScenes.primary}
          secondaryScene={activeStageScenes.secondary}
          titleBadge={
            previewMode === "PRINT_SHEET"
              ? `A4 Print Sheet (${printSheetSide})`
              : `${ID_CARD_TEMPLATE_PRESETS.find((p) => p.key === design.templateKey)?.name ?? design.templateKey}`
          }
          dimensionsLabel={
            previewMode === "PRINT_SHEET"
              ? `${printSheetGrid.paperWidthMm} × ${printSheetGrid.paperHeightMm} mm · ${printSheetGrid.cardsPerSheet} cards (${design.widthMm}×${design.heightMm} mm)`
              : `${design.widthMm} × ${design.heightMm} mm (CR80 300 DPI: ${Math.round((design.widthMm / 25.4) * 300)}×${Math.round((design.heightMm / 25.4) * 300)} px)`
          }
          canUndo={designHistory.past.length > 0}
          canRedo={designHistory.future.length > 0}
          onUndo={undoDesign}
          onRedo={redoDesign}
          onReset={resetDesign}
          onRegenerate={refreshContext}
          sideTabs={
            <div className="flex items-center gap-1 rounded-md border border-border bg-background p-0.5">
              {(["FRONT", "BACK", "SPLIT", "PRINT_SHEET"] as const).map((m) => (
                <Button
                  key={m}
                  type="button"
                  size="sm"
                  variant={previewMode === m ? "primary" : "ghost"}
                  onClick={() => setPreviewMode(m)}
                  className="h-6 px-2 text-[11px]"
                >
                  {m === "SPLIT" ? "Front + Back" : m === "PRINT_SHEET" ? "A4 Sheet" : m === "FRONT" ? "Front" : "Back"}
                </Button>
              ))}
              {previewMode === "PRINT_SHEET" ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setPrintSheetSide((s) => (s === "FRONT" ? "BACK" : "FRONT"))}
                  className="ml-1 h-6 gap-1 px-2 text-[11px]"
                >
                  <RotateCw className="size-3" /> {printSheetSide}
                </Button>
              ) : null}
            </div>
          }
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
            missingDataWarnings.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-amber-700 dark:text-amber-300">
                <AlertTriangle className="size-3.5 shrink-0" />
                <span>{missingDataWarnings.join(" · ")}</span>
              </div>
            ) : null
          }
        />
      </div>

      {/* Preview & Official Generation Action Strip */}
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
                loading={busyAction === "sample-PNG_FRONT"}
                onClick={() => handleSampleDownload("PNG_FRONT")}
                className="h-8 gap-1 text-xs"
              >
                <ImageIcon className="size-3.5" /> Front 300 DPI PNG
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                loading={busyAction === "sample-PNG_BACK"}
                onClick={() => handleSampleDownload("PNG_BACK")}
                className="h-8 gap-1 text-xs"
              >
                Back PNG
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleSampleDownload("PDF", { usePrintSheet: true, printAction: true })}
                className="h-8 gap-1 text-xs"
              >
                <Printer className="size-3.5" /> Print A4 Sheet
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                loading={busyAction === "sample-ZIP"}
                onClick={() => handleSampleDownload("ZIP")}
                className="h-8 gap-1 text-xs"
              >
                <Archive className="size-3.5" /> Sample ZIP
              </Button>
            </div>

            {ctx.permissions.canGenerateIdCard ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  loading={busyAction === "issue-PDF_INDIVIDUAL"}
                  disabled={selectedStudentIds.length === 0}
                  onClick={() => handleOfficialIssue("PDF_INDIVIDUAL")}
                  className="h-8 gap-1 text-xs"
                >
                  <ShieldCheck className="size-3.5" />
                  Issue Official ({selectedStudentIds.length}) & Download PDF
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  loading={busyAction === "issue-PDF_A4_SHEET"}
                  disabled={selectedStudentIds.length === 0}
                  onClick={() => handleOfficialIssue("PDF_A4_SHEET")}
                  className="h-8 gap-1 text-xs"
                >
                  <Printer className="size-3.5" /> Issue A4 Sheet
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  loading={busyAction === "issue-ZIP_BUNDLE"}
                  disabled={selectedStudentIds.length === 0}
                  onClick={() => handleOfficialIssue("ZIP_BUNDLE")}
                  className="h-8 gap-1 text-xs"
                >
                  <Archive className="size-3.5" /> Issue ZIP Bundle
                </Button>
              </div>
            ) : (
              <Badge variant="warning" className="text-xs">
                Official issuance restricted (read-only preview)
              </Badge>
            )}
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
              Issued ID Card Register & Verification History
            </h2>
            <p className="text-xs text-muted-foreground">
              Reprint authentic credentials on CR80/A4 sheets, download 300-DPI PNGs, reissue replacements, or revoke compromised cards.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="Search card #, student, QR ref..."
              className="h-8 w-52 text-xs"
            />
            <select
              aria-label="Filter history status"
              value={historyStatusFilter}
              onChange={(e) => setHistoryStatusFilter(e.target.value)}
              className="h-8 rounded-md border border-border bg-background px-2 text-xs"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="REVOKED">Revoked</option>
              <option value="REPLACED">Replaced</option>
            </select>
            {selectedCardIds.length > 0 && ctx.permissions.canGenerateIdCard ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  loading={busyAction === "reprint-PDF_A4_SHEET"}
                  onClick={() => handleExportExistingCards(selectedCardIds, "PDF_A4_SHEET")}
                  className="h-8 gap-1 text-xs"
                >
                  <Printer className="size-3.5" /> Reprint A4 ({selectedCardIds.length})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  loading={busyAction === "reprint-ZIP_BUNDLE"}
                  onClick={() => handleExportExistingCards(selectedCardIds, "ZIP_BUNDLE")}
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
            title="No ID cards issued yet"
            description="Select one or more students above and click Issue Official to generate verifiable student ID cards."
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
                        filteredHistory.every((c) => selectedCardIds.includes(c.id))
                      }
                      onCheckedChange={(v) =>
                        setSelectedCardIds(v ? filteredHistory.slice(0, 100).map((c) => c.id) : [])
                      }
                    />
                  </th>
                  <th className="p-2.5">Card #</th>
                  <th className="p-2.5">Student</th>
                  <th className="p-2.5">QR Reference</th>
                  <th className="p-2.5">Template</th>
                  <th className="p-2.5">Issued</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5">Issued By</th>
                  <th className="p-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredHistory.map((card) => (
                  <tr key={card.id} className="hover:bg-muted/20">
                    <td className="p-2.5">
                      <Checkbox
                        checked={selectedCardIds.includes(card.id)}
                        onCheckedChange={(v) =>
                          setSelectedCardIds((prev) =>
                            v ? [...new Set([...prev, card.id])] : prev.filter((id) => id !== card.id),
                          )
                        }
                      />
                    </td>
                    <td className="p-2.5 font-mono font-semibold text-foreground">
                      {card.cardNumber}
                    </td>
                    <td className="p-2.5">
                      <div className="font-medium text-foreground">{card.studentName}</div>
                      <div className="text-[10px] text-muted-foreground">
                        {card.admissionNumber}
                        {card.branchName ? ` · ${card.branchName}` : ""}
                      </div>
                    </td>
                    <td className="p-2.5 font-mono text-[11px] text-muted-foreground">
                      {card.qrReferenceCode}
                    </td>
                    <td className="p-2.5 text-muted-foreground">
                      {card.templateName} v{card.templateVersion}
                    </td>
                    <td className="p-2.5 text-muted-foreground">
                      {card.issuedAt.slice(0, 10)}
                    </td>
                    <td className="p-2.5">
                      <Badge
                        variant={
                          card.status === "ACTIVE"
                            ? "success"
                            : card.status === "REVOKED"
                              ? "destructive"
                              : "warning"
                        }
                        className="text-[10px]"
                      >
                        {card.status}
                      </Badge>
                    </td>
                    <td className="p-2.5 text-muted-foreground">
                      {card.issuedByName ?? "Staff"}
                    </td>
                    <td className="p-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        {card.pdfFileAssetId ? (
                          <a
                            href={`/api/v1/school/students/${card.studentId}/files/${card.pdfFileAssetId}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-7 items-center gap-1 rounded border border-border px-2 text-[11px] hover:bg-muted"
                          >
                            <FileText className="size-3" /> PDF
                          </a>
                        ) : null}
                        <a
                          href={`/api/v1/school/students/id-cards/export?cardId=${encodeURIComponent(card.id)}&format=png_front`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-7 items-center gap-1 rounded border border-border px-2 text-[11px] hover:bg-muted"
                        >
                          <ImageIcon className="size-3" /> PNG
                        </a>
                        {ctx.permissions.canGenerateIdCard && card.status === "ACTIVE" ? (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setCardModal({ mode: "REISSUE", card });
                                setCardActionReason("");
                              }}
                              className="h-7 px-2 text-[11px]"
                            >
                              Reissue
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setCardModal({ mode: "REVOKE", card });
                                setCardActionReason("");
                              }}
                              className="h-7 px-2 text-[11px] text-destructive"
                            >
                              Revoke
                            </Button>
                          </>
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
        heading="Student ID Card Design Studio"
        subheading="Design CR80 print-ready student identity cards with live preview, Devanagari support, cryptographic QR verification, and A4 duplex sheets."
        headerActions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setGalleryOpen(true)}
              className="gap-1.5"
            >
              <Sparkles className="size-3.5" /> 10 Templates
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setBrandingOpen(true)}
              className="gap-1.5"
            >
              <Settings2 className="size-3.5" /> Branding & Signature
            </Button>
          </div>
        }
        statsStrip={
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card>
              <CardContent className="flex items-center justify-between p-3.5">
                <div>
                  <p className="text-[11px] text-muted-foreground">Authorized Students</p>
                  <p className="mt-0.5 text-lg font-bold">{ctx.stats.totalStudents}</p>
                </div>
                <Users className="size-5 text-primary/70" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-3.5">
                <div>
                  <p className="text-[11px] text-muted-foreground">With Photo Ready</p>
                  <p className="mt-0.5 text-lg font-bold">{ctx.stats.studentsWithPhoto}</p>
                </div>
                <ImageIcon className="size-5 text-emerald-500/80" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-3.5">
                <div>
                  <p className="text-[11px] text-muted-foreground">Active Issued Cards</p>
                  <p className="mt-0.5 text-lg font-bold">{ctx.stats.activeIdCards}</p>
                </div>
                <CheckCircle2 className="size-5 text-indigo-500/80" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-3.5">
                <div>
                  <p className="text-[11px] text-muted-foreground">Revoked / Replaced</p>
                  <p className="mt-0.5 text-lg font-bold">{ctx.stats.revokedOrReplacedCards}</p>
                </div>
                <CreditCard className="size-5 text-amber-500/80" />
              </CardContent>
            </Card>
          </div>
        }
        leftPanelTitle="Data & Templates"
        leftPanel={leftPanel}
        centerStage={centerStage}
        rightPanelTitle="Design & Print Sheet"
        rightPanel={rightPanel}
        bottomHistorySection={bottomHistorySection}
      />

      <TemplateGalleryModal
        open={galleryOpen}
        onOpenChange={setGalleryOpen}
        title="Student ID Card Template Collection"
        description="10 architecturally distinct CR80 templates rendered live with your school palette and active student."
        items={galleryItems}
        activeKey={design.templateKey}
        onSelect={(key) => applyTemplatePreset(key as IdCardTemplateKey)}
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

      <Dialog open={cardModal !== null} onOpenChange={(o) => !o && setCardModal(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {cardModal?.mode === "REVOKE" ? (
                <XCircle className="size-4 text-destructive" />
              ) : (
                <RotateCw className="size-4 text-primary" />
              )}
              <span>
                {cardModal?.mode === "REVOKE" ? "Revoke Active ID Card" : "Reissue Replacement ID Card"}
              </span>
            </DialogTitle>
            <DialogDescription>
              Card {cardModal?.card.cardNumber} for {cardModal?.card.studentName}. Public QR verification will immediately reflect this audit action.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="card-action-reason">Official Reason (Required)</Label>
            <Input
              id="card-action-reason"
              value={cardActionReason}
              onChange={(e) => setCardActionReason(e.target.value)}
              placeholder={
                cardModal?.mode === "REVOKE"
                  ? "e.g. Reported lost on campus"
                  : "e.g. Updated student photograph / class correction"
              }
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCardModal(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant={cardModal?.mode === "REVOKE" ? "destructive" : "primary"}
              disabled={cardActionReason.trim().length < 3}
              loading={busyAction === "card-modal"}
              onClick={handleConfirmCardAction}
            >
              Confirm {cardModal?.mode === "REVOKE" ? "Revocation" : "Reissue"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
