// Client-safe labels and constants for the training module.
// Anything that does not require a database connection lives here so
// client components can import without pulling better-sqlite3 into the
// browser bundle. Server-only helpers (queries, mutations) live in
// ./training-queries.ts.
import type {
  TrainingCategory,
  TrainingLocation,
  TrainingStatus,
  EnrollmentStatus,
} from "@office/db/schema";

export const TRAINING_CATEGORY_LABELS: Record<TrainingCategory, string> = {
  technical: "Technical",
  leadership: "Leadership",
  compliance: "Compliance",
  soft_skills: "Soft skills",
  product: "Product",
  onboarding: "Onboarding",
  other: "Other",
};

export const TRAINING_LOCATION_LABELS: Record<TrainingLocation, string> = {
  office: "In office",
  remote: "Remote",
  offsite: "Offsite",
  external_venue: "External venue",
};

export const TRAINING_STATUS_LABELS: Record<TrainingStatus, string> = {
  draft: "Draft",
  scheduled: "Scheduled",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const ENROLLMENT_STATUS_LABELS: Record<EnrollmentStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  waitlisted: "Waitlisted",
  rejected: "Rejected",
  cancelled: "Cancelled",
  completed: "Completed",
  no_show: "No show",
};
