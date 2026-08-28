import { NextResponse } from "next/server";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { getCapacity } from "@/lib/work/work-queries";

export const dynamic = "force-dynamic";

export async function GET() {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "capacity", "view"); } catch (res) { return res as Response; }
  void user;
  return NextResponse.json(await getCapacity());
}
