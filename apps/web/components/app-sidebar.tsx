"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  History,
  LayoutDashboard,
  Settings,
  Users,
  Building2,
  ShieldCheck,
  CalendarRange,
  CheckCheck,
  Clock,
  Plane,
  GraduationCap,
  Landmark,
  HeartPulse,
  Stethoscope,
  Receipt,
  Car,
  CarFront,
  ChevronDown,
  ClipboardList,
  ListChecks,
  Sparkles,
  UserCog,
  FolderKanban,
  KanbanSquare,
  UserCheck,
  CalendarPlus,
  UserRound,
  ShoppingCart,
  Package,
  Boxes,
  type LucideIcon,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import type { Resource } from "@/lib/permissions/catalog";

export type NavItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  /** When set, the item only shows to users who can `view` this resource. */
  resource?: Resource;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

export const mainNav: NavItem[] = [
  { title: "Overview", url: "/dashboard", icon: LayoutDashboard },
  { title: "Audit Log", url: "/dashboard/audit-logs", icon: History, resource: "audit_logs" },
  { title: "Settings", url: "/dashboard/settings", icon: Settings },
];

export const peopleNav: NavItem[] = [
  { title: "People", url: "/dashboard/people", icon: Users, resource: "employees" },
  { title: "Departments", url: "/dashboard/departments", icon: Building2, resource: "departments" },
  { title: "Roles", url: "/dashboard/roles", icon: ShieldCheck, resource: "roles" },
  { title: "Users", url: "/dashboard/people/users", icon: UserCog, resource: "users" },
  { title: "Access Roles", url: "/dashboard/people/access-roles", icon: ShieldCheck, resource: "access_roles" },
];

export const timeOffNav: NavItem[] = [
  { title: "My requests", url: "/dashboard/time-off", icon: CalendarRange, resource: "time_off" },
  { title: "Approvals", url: "/dashboard/time-off/approvals", icon: CheckCheck, resource: "time_off" },
  { title: "Attendance", url: "/dashboard/time-off/attendance", icon: Clock, resource: "attendance" },
];

export const hrisNav: NavItem[] = [
  { title: "Business Trips", url: "/dashboard/business-trips", icon: Plane, resource: "business_trips" },
  { title: "Training", url: "/dashboard/training", icon: GraduationCap, resource: "training" },
  { title: "Loans", url: "/dashboard/loans", icon: Landmark, resource: "loans" },
];

export const benefitsNav: NavItem[] = [
  { title: "Overview", url: "/dashboard/benefits", icon: HeartPulse, resource: "benefits_plans" },
  { title: "Plans", url: "/dashboard/benefits/plans", icon: Stethoscope, resource: "benefits_plans" },
  { title: "Enrollments", url: "/dashboard/benefits/enrollments", icon: Users, resource: "benefits_enrollments" },
  { title: "Claims", url: "/dashboard/benefits/claims", icon: Receipt, resource: "benefits_claims" },
  { title: "Approvals", url: "/dashboard/benefits/claims/approvals", icon: CheckCheck, resource: "benefits_claims" },
];

export const onboardingNav: NavItem[] = [
  { title: "Overview", url: "/dashboard/onboarding", icon: Sparkles, resource: "onboarding_plans" },
  { title: "Plans", url: "/dashboard/onboarding/plans", icon: ListChecks, resource: "onboarding_plans" },
  { title: "Templates", url: "/dashboard/onboarding/templates", icon: ClipboardList, resource: "onboarding_templates" },
];

export const meetingsNav: NavItem[] = [
  { title: "Schedule Meeting", url: "/dashboard/meetings", icon: CalendarPlus, resource: "meetings" },
];

export const operationsNav: NavItem[] = [
  { title: "Carpool Requests", url: "/dashboard/carpool", icon: Car, resource: "carpool_requests" },
  { title: "Vehicle Registry", url: "/dashboard/cars", icon: CarFront, resource: "cars" },
];

export const salesNav: NavItem[] = [
  { title: "Customers", url: "/dashboard/customers", icon: UserRound, resource: "customers" },
  { title: "Products", url: "/dashboard/products", icon: Package, resource: "products" },
  { title: "Inventory", url: "/dashboard/inventory", icon: Boxes, resource: "products" },
  { title: "Orders", url: "/dashboard/orders", icon: ShoppingCart, resource: "orders" },
];

export const workNav: NavItem[] = [
  { title: "Projects", url: "/dashboard/work/projects", icon: FolderKanban, resource: "projects" },
  { title: "Task Board", url: "/dashboard/work/tasks", icon: KanbanSquare, resource: "tasks" },
  { title: "Resource Capacity", url: "/dashboard/work/capacity", icon: UserCheck, resource: "capacity" },
];

export const groups: NavGroup[] = [
  { label: "Workspace", items: mainNav },
  { label: "People", items: peopleNav },
  { label: "Time Off", items: timeOffNav },
  { label: "HRIS", items: hrisNav },
  { label: "Onboarding", items: onboardingNav },
  { label: "Benefits", items: benefitsNav },
  { label: "Work Management", items: workNav },
  { label: "Meetings", items: meetingsNav },
  { label: "Operations", items: operationsNav },
  { label: "Sales", items: salesNav },
];

const COLLAPSED_STORAGE_KEY = "office.sidebar.groups";

function readCollapsed(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(COLLAPSED_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function writeCollapsed(state: Record<string, boolean>) {
  try {
    window.localStorage.setItem(
      COLLAPSED_STORAGE_KEY,
      JSON.stringify(state),
    );
  } catch {
    /* ignore quota / private-mode failures */
  }
}

function isItemActive(itemUrl: string, pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (itemUrl === "/dashboard") {
    return path === "/dashboard";
  }
  return path === itemUrl || path.startsWith(`${itemUrl}/`);
}

function NavList({ items, pathname }: { items: NavItem[]; pathname: string }) {
  return (
    <SidebarMenu>
      {items.map((item) => {
        const isActive = isItemActive(item.url, pathname);
        return (
          <SidebarMenuItem key={item.title}>
            <SidebarMenuButton
              asChild
              isActive={isActive}
              tooltip={item.title}
            >
              <Link
                href={item.url}
                aria-current={isActive ? "page" : undefined}
              >
                <item.icon aria-hidden="true" />
                <span>{item.title}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

function CollapsibleSidebarGroup({
  group,
  pathname,
}: {
  group: NavGroup;
  pathname: string;
}) {
  const [open, setOpen] = React.useState<boolean>(true);
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    const stored = readCollapsed();
    if (group.label in stored) {
      setOpen(stored[group.label]);
    }
    setHydrated(true);
  }, [group.label]);

  const hasActive = group.items.some((it) => isItemActive(it.url, pathname));
  const effectiveOpen = hasActive ? true : !hydrated || open;

  const onToggle = () => {
    const next = !open;
    setOpen(next);
    const all = readCollapsed();
    all[group.label] = !next;
    writeCollapsed(all);
  };

  return (
    <SidebarGroup>
      <SidebarGroupLabel asChild>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={effectiveOpen}
          aria-controls={`sidebar-group-${group.label}`}
          className="flex w-full items-center justify-between"
        >
          <span>{group.label}</span>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform",
              !effectiveOpen && "-rotate-90",
            )}
          />
        </button>
      </SidebarGroupLabel>
      <SidebarGroupContent
        id={`sidebar-group-${group.label}`}
        hidden={!effectiveOpen}
      >
        <NavList items={group.items} pathname={pathname} />
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

export function AppSidebar({
  allowedResources,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  allowedResources: Resource[];
}) {
  const pathname = usePathname();

  const filteredGroups: NavGroup[] = groups
    .map((g) => ({
      ...g,
      items: g.items.filter(
        (i) => !i.resource || allowedResources.includes(i.resource),
      ),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/dashboard">
                <div
                  aria-hidden="true"
                  className="flex aspect-square size-8 items-center justify-center rounded-lg bg-foreground text-background"
                >
                  <span className="text-sm font-bold">O</span>
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">Office</span>
                  <span className="truncate text-xs text-muted-foreground">
                    Admin Dashboard
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {filteredGroups.map((g) => (
          <CollapsibleSidebarGroup
            key={g.label}
            group={g}
            pathname={pathname}
          />
        ))}
      </SidebarContent>

      <SidebarRail />
    </Sidebar>
  );
}
