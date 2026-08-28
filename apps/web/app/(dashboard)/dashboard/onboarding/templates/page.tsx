import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { Plus } from "lucide-react";
import { db, schema } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { resolveCrudPermissions } from "@/lib/permissions/page-guards";
import { getCurrentUser } from "@/lib/session";
import { OnboardingTemplatesDataTable } from "@/components/onboarding/onboarding-templates-data-table";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Onboarding templates",
  description: "Reusable onboarding plan templates.",
};

type Row = {
  id: string;
  name: string;
  description: string | null;
  departmentId: string | null;
  departmentName: string | null;
  estimatedDays: number | null;
  createdAt: Date;
  taskCount: number;
  planCount: number;
};

export default async function TemplatesListPage() {
  const actor = await getCurrentUser();
  if (!actor) throw new Error("Unauthenticated");
  const perms = await resolveCrudPermissions(actor, "onboarding_templates");
  const rows: Row[] = await db
    .select({
      id: schema.onboardingTemplates.id,
      name: schema.onboardingTemplates.name,
      description: schema.onboardingTemplates.description,
      departmentId: schema.onboardingTemplates.departmentId,
      departmentName: schema.departments.name,
      estimatedDays: schema.onboardingTemplates.estimatedDays,
      createdAt: schema.onboardingTemplates.createdAt,
      taskCount: sql<number>`(SELECT COUNT(*) FROM onboarding_template_tasks t WHERE t.template_id = ${schema.onboardingTemplates.id})`,
      planCount: sql<number>`(SELECT COUNT(*) FROM onboarding_plans p WHERE p.template_id = ${schema.onboardingTemplates.id})`,
    })
    .from(schema.onboardingTemplates)
    .leftJoin(
      schema.departments,
      eq(schema.departments.id, schema.onboardingTemplates.departmentId),
    )
    .orderBy(desc(schema.onboardingTemplates.createdAt));

  return (
    <div className="enter-up space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight focus:outline-none"
          >
            Onboarding templates
          </h1>
          <p className="text-sm text-muted-foreground">
            Define the tasks and training sessions a new hire should complete.
          </p>
        </div>
        {perms.canCreate && (
          <Button asChild>
            <Link href="/dashboard/onboarding/templates/new">
              <Plus aria-hidden="true" className="size-4" />
              New template
            </Link>
          </Button>
        )}
      </div>

      <OnboardingTemplatesDataTable rows={rows} />
    </div>
  );
}
