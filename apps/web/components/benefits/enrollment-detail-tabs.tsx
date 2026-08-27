"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatDate } from "@/lib/format";

type Dependent = {
  id: string;
  fullName: string;
  relationship: string;
  dateOfBirth: Date | string | null;
  gender: string | null;
  idNumber: string | null;
};

type Claim = {
  id: string;
  category: string;
  serviceDate: Date | string;
  amount: number;
  currency: string;
  status: string;
};

export function EnrollmentDetailTabs({
  enrollmentId,
  employeeName,
  planName,
  tierName,
  monthlyPremium,
  currency,
  effectiveDate,
  endDate,
  status,
  decisionNote,
  decidedAt,
  dependents,
  claims,
}: {
  enrollmentId: string;
  employeeName: string;
  planName: string;
  tierName: string;
  monthlyPremium: number;
  currency: string;
  effectiveDate: Date | string;
  endDate: Date | string | null;
  status: string;
  decisionNote: string | null;
  decidedAt: Date | string | null;
  dependents: Dependent[];
  claims: Claim[];
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  async function endEnrollment() {
    if (status !== "active") return;
    const today = new Date().toISOString().slice(0, 10);
    const date = window.prompt(
      `End this enrollment on which date? (YYYY-MM-DD, today=${today})`,
      today,
    );
    if (!date) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/benefits/enrollments/${enrollmentId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "end", endDate: date }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Request failed");
      }
      toast.success("Enrollment ended");
      router.refresh();
    } catch (err) {
      toast.error("Could not end enrollment", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setBusy(false);
    }
  }

  async function cancelEnrollment() {
    if (status === "cancelled" || status === "ended") return;
    const reason = window.prompt("Reason for cancelling this enrollment?");
    if (!reason) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/benefits/enrollments/${enrollmentId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "cancel", reason }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Request failed");
      }
      toast.success("Enrollment cancelled");
      router.refresh();
    } catch (err) {
      toast.error("Could not cancel enrollment", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Tabs defaultValue="overview" className="w-full">
      <TabsList>
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="dependents">
          Dependents ({dependents.length})
        </TabsTrigger>
        <TabsTrigger value="claims">Claims ({claims.length})</TabsTrigger>
      </TabsList>
      <TabsContent value="overview" className="space-y-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Coverage</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <div className="text-muted-foreground">Employee</div>
              <div className="font-medium">{employeeName}</div>
            </div>
            <div>
              <div className="text-muted-foreground">Plan / tier</div>
              <div className="font-medium">
                {planName} — {tierName}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">Monthly premium</div>
              <div className="font-medium">
                {formatCurrency(monthlyPremium, currency)}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">Status</div>
              <div className="font-medium capitalize">{status}</div>
            </div>
            <div>
              <div className="text-muted-foreground">Effective</div>
              <div className="font-medium">
                {formatDate(effectiveDate)} →{" "}
                {endDate ? formatDate(endDate) : "open-ended"}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">Decided at</div>
              <div className="font-medium">
                {decidedAt ? formatDate(decidedAt) : "—"}
              </div>
            </div>
            {decisionNote ? (
              <div className="sm:col-span-2">
                <div className="text-muted-foreground">Decision note</div>
                <div>{decisionNote}</div>
              </div>
            ) : null}
          </CardContent>
        </Card>
        {status === "active" ? (
          <div className="flex gap-2">
            <Button variant="outline" onClick={endEnrollment} disabled={busy}>
              End coverage
            </Button>
            <Button
              variant="destructive"
              onClick={cancelEnrollment}
              disabled={busy}
            >
              Cancel enrollment
            </Button>
          </div>
        ) : null}
      </TabsContent>
      <TabsContent value="dependents" className="space-y-3">
        {dependents.length === 0 ? (
          <div className="rounded-md border border-dashed p-6 text-sm text-muted-foreground">
            No dependents on this enrollment.
          </div>
        ) : (
          <Card>
            <CardContent className="divide-y p-0">
              {dependents.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between p-3"
                >
                  <div>
                    <div className="font-medium">{d.fullName}</div>
                    <div className="text-xs text-muted-foreground">
                      {d.relationship}
                      {d.dateOfBirth ? ` · DOB ${formatDate(d.dateOfBirth)}` : ""}
                      {d.gender ? ` · ${d.gender}` : ""}
                    </div>
                  </div>
                  {d.idNumber ? (
                    <div className="text-xs text-muted-foreground">
                      ID {d.idNumber}
                    </div>
                  ) : null}
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </TabsContent>
      <TabsContent value="claims" className="space-y-3">
        {claims.length === 0 ? (
          <div className="rounded-md border border-dashed p-6 text-sm text-muted-foreground">
            No claims filed against this enrollment yet.
          </div>
        ) : (
          <Card>
            <CardContent className="divide-y p-0">
              {claims.map((c) => (
                <a
                  key={c.id}
                  href={`/dashboard/benefits/claims/${c.id}`}
                  className="flex items-center justify-between p-3 hover:bg-muted/30"
                >
                  <div>
                    <div className="font-medium capitalize">{c.category}</div>
                    <div className="text-xs text-muted-foreground">
                      Service {formatDate(c.serviceDate)} · {c.status.replaceAll("_", " ")}
                    </div>
                  </div>
                  <div className="font-medium">
                    {formatCurrency(c.amount, c.currency)}
                  </div>
                </a>
              ))}
            </CardContent>
          </Card>
        )}
      </TabsContent>
    </Tabs>
  );
}
