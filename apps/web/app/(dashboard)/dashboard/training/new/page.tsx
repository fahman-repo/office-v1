import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TrainingForm } from "@/components/hris/training/training-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New training",
  description: "Create a new training session, set the schedule, and assign trainers.",
};

export default function NewTrainingPage() {
  return (
    <div className="enter-up space-y-4">
      <Button asChild variant="ghost" size="sm">
        <Link href="/dashboard/training">
          <ArrowLeft aria-hidden="true" className="size-4" />
          All trainings
        </Link>
      </Button>
      <Card>
        <CardHeader>
          <CardTitle as="h2">New training</CardTitle>
          <CardDescription>
            Set the schedule, trainer, and materials. You can save as a draft and publish later.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TrainingForm mode="create" />
        </CardContent>
      </Card>
    </div>
  );
}
