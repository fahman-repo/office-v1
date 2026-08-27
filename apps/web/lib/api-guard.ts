export { requireUser, requireRole } from "@/lib/session";
export type { CurrentUser, Role } from "@/lib/session";
export {
  requirePermission,
  canView,
  getEffectivePermissions,
  canDo,
} from "@/lib/permissions/guards";