import { redirect } from "next/navigation";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { SiteHeader } from "@/components/site-header";
import { getCurrentUser } from "@/lib/session";
import { getEffectivePermissions } from "@/lib/permissions/guards";
import { RESOURCES, type Resource } from "@/lib/permissions/catalog";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.mustResetPassword) {
    redirect("/reset-required");
  }

  const perms = await getEffectivePermissions(user);

  const allowedResources: Resource[] = (RESOURCES as readonly Resource[]).filter(
    (r) => perms.has(`${r}.view`),
  );

  return (
    <SidebarProvider>
      <AppSidebar allowedResources={allowedResources} />
      <SidebarInset>
        <SiteHeader
          user={{
            name: user.name,
            email: user.email,
            avatar: "",
          }}
        />
        <div
          id="main"
          className="safe-bottom flex flex-1 flex-col gap-4 p-4 md:gap-6 md:p-6"
          tabIndex={-1}
        >
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}