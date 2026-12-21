"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const LEAD_STATUSES = ["new", "contacted", "qualified", "proposal_sent", "won", "lost", "archived"] as const;
const LEAD_PRIORITIES = ["low", "normal", "high", "urgent"] as const;

export async function signOutAdmin() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

export async function updateLead(formData: FormData) {
  const leadId = String(formData.get("leadId") || "");
  const status = String(formData.get("status") || "");
  const priority = String(formData.get("priority") || "");
  const assigneeValue = String(formData.get("assignedTo") || "");
  const note = String(formData.get("note") || "").trim().slice(0, 1000);

  if (!/^[0-9a-f-]{36}$/i.test(leadId)) {
    throw new Error("Invalid lead reference.");
  }
  if (!LEAD_STATUSES.includes(status as (typeof LEAD_STATUSES)[number])) {
    throw new Error("Choose a valid lead status.");
  }
  if (!LEAD_PRIORITIES.includes(priority as (typeof LEAD_PRIORITIES)[number])) {
    throw new Error("Choose a valid priority.");
  }
  const assignedTo = assigneeValue && assigneeValue !== "unassigned" ? assigneeValue : null;
  if (assignedTo && !/^[0-9a-f-]{36}$/i.test(assignedTo)) {
    throw new Error("Choose a valid team member.");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error: claimsError } = await supabase.auth.getClaims();
  const claims = data?.claims as Record<string, unknown> | undefined;
  const appMetadata = claims?.app_metadata as Record<string, unknown> | undefined;
  const role = appMetadata?.role;

  if (claimsError || !claims || !["owner", "admin", "sales"].includes(String(role || ""))) {
    throw new Error("You are not authorised to manage leads.");
  }

  const { error } = await supabase.rpc("manage_lead", {
    p_lead_id: leadId,
    p_status: status,
    p_priority: priority,
    p_assigned_to: assignedTo,
    p_note: note || null
  });

  if (error) {
    throw new Error(error.message || "The lead could not be updated.");
  }

  revalidatePath("/admin");
  revalidatePath("/admin/leads");
  revalidatePath("/admin/activity");
}
