export const LOAN_STATUS_LABELS: Record<string, string> = {
  pending_manager: "Pending manager",
  pending_hr: "Pending HR",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
  completed: "Completed",
};

export const LOAN_STATUS_VARIANTS: Record<
  string,
  "success" | "warning" | "secondary" | "destructive" | "info" | "outline"
> = {
  pending_manager: "warning",
  pending_hr: "info",
  approved: "success",
  rejected: "destructive",
  cancelled: "secondary",
  completed: "secondary",
};

export const LOAN_PAYMENT_STATUS_LABELS: Record<string, string> = {
  scheduled: "Scheduled",
  paid: "Paid",
};

export const LOAN_PAYMENT_STATUS_VARIANTS: Record<
  string,
  "success" | "warning" | "secondary" | "destructive" | "info" | "outline"
> = {
  scheduled: "outline",
  paid: "success",
};