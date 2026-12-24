import { z } from "zod";

export const ticketCreateInputSchema = z.object({
  branchId: z.uuid().optional(),
  categoryId: z.uuid(),
  subject: z.string().trim().min(3).max(200),
  description: z.string().trim().min(10).max(20_000),
  priority: z.enum(["LOW","MEDIUM","HIGH","URGENT","CRITICAL"]).default("MEDIUM"),
  relatedResourceRef: z.string().trim().max(128).optional(),
  idempotencyKey: z.string().trim().min(16).max(128).regex(/^[A-Za-z0-9._:-]+$/),
}).strict();

export const ticketReplyInputSchema = z.object({
  body: z.string().trim().min(1).max(20_000),
  attachmentIds: z.array(z.uuid()).max(10).default([]),
}).strict();

export const ticketInternalNoteSchema = z.object({
  body: z.string().trim().min(1).max(20_000),
}).strict();

export const ticketFeedbackSchema = z.object({
  rating: z.number().int().min(1).max(5),
  resolved: z.boolean(),
  comment: z.string().trim().max(1000).optional(),
}).strict();

export const featureRequestInputSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(10).max(20_000),
  module: z.string().trim().min(1).max(80),
  useCase: z.string().trim().min(10).max(20_000),
}).strict();

export const bugReportInputSchema = z.object({
  module: z.string().trim().min(1).max(80),
  summary: z.string().trim().min(3).max(200),
  expected: z.string().trim().min(3).max(20_000),
  actual: z.string().trim().min(3).max(20_000),
  reproduction: z.string().trim().min(3).max(20_000),
  browserVersion: z.string().trim().max(200).optional(),
  impactLevel: z.enum(["LOW","MEDIUM","HIGH","CRITICAL"]),
  safeDiagnosticRef: z.string().trim().max(128).optional(),
}).strict();

export const ticketAssignmentSchema = z.object({
  platformMembershipId: z.uuid(),
  teamId: z.uuid().optional(),
  reason: z.string().trim().min(3).max(500),
}).strict();

export const knowledgeArticleInputSchema = z.object({
  slug: z.string().trim().min(3).max(200).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().trim().min(3).max(200),
  summary: z.string().trim().min(3).max(500),
  content: z.string().trim().min(10).max(100_000),
  categoryKey: z.string().trim().min(1).max(80),
  audience: z.enum(["PUBLIC", "SCHOOL", "EMPLOYEE"]),
  status: z.enum(["DRAFT", "IN_REVIEW", "PUBLISHED", "ARCHIVED"]),
}).strict();
