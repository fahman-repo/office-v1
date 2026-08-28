import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { desc, asc } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db, schema } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { TemplateForm } from "@/components/onboarding/template-form";
import { resolveCrudPermissions } from "@/lib/permissions/page-guards";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New onboarding template",
  description: "Create a reusable onboarding plan template.",
};

export default async function NewTemplatePage() {
  const actor = await getCurrentUser();
  if (!actor) notFound();
  const perms = await resolveCrudPermissions(actor, "onboarding_templates");
  if (!perms.canCreate) notFound();
  const [departments, trainings] = await Promise.all([
    db
      .select({ id: schema.departments.id, name: schema.departments.name })
      .from(schema.departments)
      .orderBy(asc(schema.departments.name)),
    db
      .select({
        id: schema.trainings.id,
        title: schema.trainings.title,
        startAt: schema.trainings.startAt,
      })
      .from(schema.trainings)
      .orderBy(desc(schema.trainings.startAt))
      .limit(50),
  ]);

  return (
    <div className="enter-up space-y-4">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/dashboard/onboarding/templates">
            <ArrowLeft aria-hidden="true" className="size-4" />
            Back to templates
          </Link>
        </Button>
      </div>
      <div>
        <h1
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight focus:outline-none"
        >
          New onboarding template
        </h1>
        <p className="text-sm text-muted-foreground">
          Build a reusable onboarding plan that can be applied to any new hire.
        </p>
      </div>
      <TemplateForm
        mode="create"
        departments={departments.map((d) => ({ id: d.id, label: d.name }))}
        trainings={trainings.map((t) => ({
          id: t.id,
          label: t.title,
        }))}
      />
    </div>
  );
}
