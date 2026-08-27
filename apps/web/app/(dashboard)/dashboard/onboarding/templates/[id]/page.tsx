import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Edit, Sparkles } from "lucide-react";
import { db, schema } from "@/lib/db";
import { asc, eq } from "drizzle-orm";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const [t] = await db
    .select({ name: schema.onboardingTemplates.name })
    .from(schema.onboardingTemplates)
    .where(eq(schema.onboardingTemplates.id, id));
  if (!t) return { title: "Template not found" };
  return { title: t.name, description: "Onboarding template" };
}

const ownerLabels: Record<string, string> = {
  hr: "HR",
  manager: "Manager",
  employee: "Employee",
};

export default async function TemplateDetailPage({ params }: PageProps) {
  const { id } = await params;
  const [template] = await db
    .select({
      id: schema.onboardingTemplates.id,
      name: schema.onboardingTemplates.name,
      description: schema.onboardingTemplates.description,
      departmentId: schema.onboardingTemplates.departmentId,
      estimatedDays: schema.onboardingTemplates.estimatedDays,
      createdAt: schema.onboardingTemplates.createdAt,
      departmentName: schema.departments.name,
    })
    .from(schema.onboardingTemplates)
    .leftJoin(
      schema.departments,
      eq(schema.departments.id, schema.onboardingTemplates.departmentId),
    )
    .where(eq(schema.onboardingTemplates.id, id));
  if (!template) notFound();

  const tasks = await db
    .select({
      id: schema.onboardingTemplateTasks.id,
      title: schema.onboardingTemplateTasks.title,
      description: schema.onboardingTemplateTasks.description,
      category: schema.onboardingTemplateTasks.category,
      ownerRole: schema.onboardingTemplateTasks.ownerRole,
      dueOffsetDays: schema.onboardingTemplateTasks.dueOffsetDays,
      trainingId: schema.onboardingTemplateTasks.trainingId,
      trainingTitle: schema.trainings.title,
    })
    .from(schema.onboardingTemplateTasks)
    .leftJoin(
      schema.trainings,
      eq(schema.trainings.id, schema.onboardingTemplateTasks.trainingId),
    )
    .where(eq(schema.onboardingTemplateTasks.templateId, id))
    .orderBy(asc(schema.onboardingTemplateTasks.orderIndex));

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

      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center justify-between gap-2">
            <span>{template.name}</span>
            <div className="flex gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href={`/dashboard/onboarding/hires?template=${template.id}`}>
                  <Sparkles aria-hidden="true" className="size-4" />
                  Use for new hire
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link
                  href={`/dashboard/onboarding/templates/${template.id}/edit`}
                >
                  <Edit aria-hidden="true" className="size-4" />
                  Edit
                </Link>
              </Button>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {template.description && (
            <p className="text-muted-foreground">{template.description}</p>
          )}
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span>Department: {template.departmentName ?? "Any"}</span>
            <span>
              Estimated: {template.estimatedDays ?? "—"} day
              {template.estimatedDays === 1 ? "" : "s"}
            </span>
            <span>Created {formatDate(template.createdAt)}</span>
            <span>{tasks.length} task{tasks.length === 1 ? "" : "s"}</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tasks</CardTitle>
        </CardHeader>
        <CardContent>
          {tasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              This template has no tasks.
            </p>
          ) : (
            <ol className="space-y-2 text-sm">
              {tasks.map((t, idx) => (
                <li key={t.id} className="rounded-md border p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">
                      {idx + 1}. {t.title}
                    </span>
                    <Badge variant="outline" className="capitalize">
                      {t.category.replace("_", " ")}
                    </Badge>
                    <Badge variant="secondary">
                      {ownerLabels[t.ownerRole] ?? t.ownerRole}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      +{t.dueOffsetDays}d
                    </span>
                  </div>
                  {t.description && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t.description}
                    </p>
                  )}
                  {t.trainingTitle && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Auto-enroll into:{" "}
                      <Link
                        href={`/dashboard/training/${t.trainingId ?? ""}`}
                        className="underline"
                      >
                        {t.trainingTitle}
                      </Link>
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
