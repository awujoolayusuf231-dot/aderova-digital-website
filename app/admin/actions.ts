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
  const followUpValue = String(formData.get("nextFollowUpDate") || "").trim();
  const nextFollowUpDate = followUpValue || null;
  if (nextFollowUpDate && !/^\d{4}-\d{2}-\d{2}$/.test(nextFollowUpDate)) {
    throw new Error("Choose a valid follow-up date.");
  }
  if (nextFollowUpDate && nextFollowUpDate < new Date().toISOString().slice(0, 10)) {
    throw new Error("Follow-up date cannot be in the past.");
  }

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
    p_note: note || null,
    p_next_follow_up_date: nextFollowUpDate
  });

  if (error) {
    throw new Error(error.message || "The lead could not be updated.");
  }

  revalidatePath("/admin");
  revalidatePath("/admin/leads");
  revalidatePath("/admin/activity");
}


function articleSlug(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100);
}

async function knowledgeEditorContext() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims as Record<string, unknown> | undefined;
  const metadata = claims?.app_metadata as Record<string, unknown> | undefined;
  const role = String(metadata?.role || "");
  if (error || !claims || !["owner", "admin", "editor"].includes(role)) {
    throw new Error("You are not authorised to manage knowledge articles.");
  }
  return { supabase, claims, role };
}

export async function saveKnowledgeArticle(formData: FormData) {
  const id = String(formData.get("articleId") || "").trim();
  const title = String(formData.get("title") || "").trim();
  const category = String(formData.get("category") || "").trim();
  const summary = String(formData.get("summary") || "").trim();
  const content = String(formData.get("content") || "").trim();
  const requestedSlug = String(formData.get("slug") || "").trim();
  const slug = articleSlug(requestedSlug || title);
  const isPublished = formData.get("isPublished") === "on";

  if (id && !/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Invalid article reference.");
  if (title.length < 3 || title.length > 160) throw new Error("Title must be between 3 and 160 characters.");
  if (!category || category.length > 80) throw new Error("Enter a category of no more than 80 characters.");
  if (!slug || slug.length < 3) throw new Error("Enter a valid article slug.");
  if (summary.length > 500) throw new Error("Summary must be no more than 500 characters.");
  if (content.length < 30 || content.length > 50000) throw new Error("Article content must be between 30 and 50,000 characters.");

  const { supabase, claims } = await knowledgeEditorContext();
  const userId = typeof claims.sub === "string" ? claims.sub : null;
  const payload = {
    title, category, slug, summary: summary || null, content,
    is_published: isPublished,
    approved_for_ai: false,
    updated_by: userId
  };

  const query = id
    ? supabase.from("knowledge_articles").update(payload).eq("id", id)
    : supabase.from("knowledge_articles").insert({ ...payload, created_by: userId });

  const { error } = await query;
  if (error) {
    if (error.code === "23505") throw new Error("That article slug is already in use. Choose another one.");
    throw new Error(error.message || "The article could not be saved.");
  }

  revalidatePath("/admin/knowledge");
  revalidatePath("/admin/activity");
}

export async function setKnowledgeAiApproval(formData: FormData) {
  const id = String(formData.get("articleId") || "").trim();
  const approved = formData.get("approved") === "true";
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Invalid article reference.");

  const { supabase, claims, role } = await knowledgeEditorContext();
  if (!["owner", "admin"].includes(role)) {
    throw new Error("Only the platform owner or an admin can approve AI knowledge.");
  }

  const userId = typeof claims.sub === "string" ? claims.sub : null;
  const { error } = await supabase.from("knowledge_articles")
    .update({ approved_for_ai: approved, updated_by: userId })
    .eq("id", id);

  if (error) throw new Error(error.message || "AI approval could not be updated.");
  revalidatePath("/admin/knowledge");
}


const PROJECT_STATUSES = ["planning", "in_progress", "on_hold", "review", "completed", "cancelled"] as const;
async function projectManagerContext() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims as Record<string, unknown> | undefined;
  const metadata = claims?.app_metadata as Record<string, unknown> | undefined;
  const role = String(metadata?.role || "");
  if (error || !claims || !["owner", "admin", "sales"].includes(role)) throw new Error("You are not authorised to manage client projects.");
  return { supabase, userId: typeof claims.sub === "string" ? claims.sub : null };
}

export async function createClientProject(formData: FormData) {
  const clientUserId = String(formData.get("clientUserId") || "").trim();
  const name = String(formData.get("name") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const dueDate = String(formData.get("dueDate") || "").trim() || null;
  const startDate = String(formData.get("startDate") || "").trim() || null;
  if (!/^[0-9a-f-]{36}$/i.test(clientUserId)) throw new Error("Choose an active client account.");
  if (name.length < 3 || name.length > 160) throw new Error("Project name must be between 3 and 160 characters.");
  if (description.length > 5000) throw new Error("Project description is too long.");
  if (startDate && dueDate && dueDate < startDate) throw new Error("Due date cannot be before the start date.");
  const { supabase, userId } = await projectManagerContext();
  const { error } = await supabase.from("client_projects").insert({
    client_user_id: clientUserId, name, description: description || null,
    start_date: startDate, due_date: dueDate, created_by: userId
  });
  if (error) throw new Error(error.message || "Project could not be created.");
  revalidatePath("/admin/projects");
  revalidatePath("/portal");
}

export async function updateClientProject(formData: FormData) {
  const id = String(formData.get("projectId") || "").trim();
  const status = String(formData.get("status") || "");
  const progressValue = Number(formData.get("progress"));
  const dueDate = String(formData.get("dueDate") || "").trim() || null;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Invalid project reference.");
  if (!PROJECT_STATUSES.includes(status as (typeof PROJECT_STATUSES)[number])) throw new Error("Choose a valid project status.");
  if (!Number.isInteger(progressValue) || progressValue < 0 || progressValue > 100) throw new Error("Progress must be between 0 and 100.");
  const progress = status === "completed" ? 100 : progressValue;
  const { supabase } = await projectManagerContext();
  const { error } = await supabase.from("client_projects").update({ status, progress, due_date: dueDate }).eq("id", id);
  if (error) throw new Error(error.message || "Project could not be updated.");
  revalidatePath("/admin/projects");
  revalidatePath("/portal");
}

export async function createProjectMilestone(formData: FormData) {
  const projectId = String(formData.get("projectId") || "").trim();
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const dueDate = String(formData.get("dueDate") || "").trim() || null;
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) throw new Error("Invalid project reference.");
  if (title.length < 2 || title.length > 160) throw new Error("Milestone title must be between 2 and 160 characters.");
  if (description.length > 3000) throw new Error("Milestone description is too long.");
  const { supabase } = await projectManagerContext();
  const { error } = await supabase.from("project_milestones").insert({ project_id: projectId, title, description: description || null, due_date: dueDate });
  if (error) throw new Error(error.message || "Milestone could not be created.");
  revalidatePath("/admin/projects");
  revalidatePath("/portal");
}

export async function updateProjectMilestone(formData: FormData) {
  const id = String(formData.get("milestoneId") || "").trim();
  const status = String(formData.get("status") || "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Invalid milestone reference.");
  if (!["upcoming", "in_progress", "completed", "blocked"].includes(status)) throw new Error("Choose a valid milestone status.");
  const { supabase } = await projectManagerContext();
  const { error } = await supabase.from("project_milestones").update({ status }).eq("id", id);
  if (error) throw new Error(error.message || "Milestone could not be updated.");
  revalidatePath("/admin/projects");
  revalidatePath("/portal");
}


export async function updateProjectFileApproval(formData: FormData) {
  const fileId = String(formData.get("fileId") || "").trim();
  const approvalStatus = String(formData.get("approvalStatus") || "");
  const note = String(formData.get("clientNote") || "").trim().slice(0, 2000);
  if (!/^[0-9a-f-]{36}$/i.test(fileId)) throw new Error("Invalid file reference.");
  if (!["shared", "approved", "revision_requested"].includes(approvalStatus)) throw new Error("Choose a valid file review status.");
  const supabase = await createSupabaseServerClient();
  const { data, error: claimsError } = await supabase.auth.getClaims();
  const claims = data?.claims as Record<string, unknown> | undefined;
  const metadata = claims?.app_metadata as Record<string, unknown> | undefined;
  if (claimsError || !claims || !["owner", "admin", "sales", "support"].includes(String(metadata?.role || ""))) {
    throw new Error("You are not authorised to review project files.");
  }
  const { error } = await supabase.from("project_files").update({
    approval_status: approvalStatus,
    client_note: note || null,
    visibility: "client"
  }).eq("id", fileId);
  if (error) throw new Error(error.message || "File review could not be saved.");
  revalidatePath("/admin/projects");
  revalidatePath("/portal");
}


async function invoiceManagerContext() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims as Record<string, unknown> | undefined;
  const metadata = claims?.app_metadata as Record<string, unknown> | undefined;
  const role = String(metadata?.role || "");
  if (error || !claims || !["owner", "admin", "sales"].includes(role)) {
    throw new Error("You are not authorised to manage invoices.");
  }
  return { supabase, userId: typeof claims.sub === "string" ? claims.sub : null, role };
}

export async function createClientInvoice(formData: FormData) {
  const clientUserId = String(formData.get("clientUserId") || "").trim();
  const projectIdValue = String(formData.get("projectId") || "").trim();
  const invoiceNumber = String(formData.get("invoiceNumber") || "").trim().toUpperCase();
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const currency = String(formData.get("currency") || "NGN").trim().toUpperCase();
  const subtotal = Number(formData.get("subtotal"));
  const taxAmount = Number(formData.get("taxAmount") || 0);
  const issueDate = String(formData.get("issueDate") || "").trim();
  const dueDate = String(formData.get("dueDate") || "").trim() || null;
  const status = String(formData.get("status") || "draft");
  if (!/^[0-9a-f-]{36}$/i.test(clientUserId)) throw new Error("Choose an active client.");
  if (projectIdValue && !/^[0-9a-f-]{36}$/i.test(projectIdValue)) throw new Error("Choose a valid project.");
  if (!/^[A-Z0-9][A-Z0-9/-]{2,39}$/.test(invoiceNumber)) throw new Error("Enter a valid invoice number.");
  if (title.length < 3 || title.length > 180) throw new Error("Invoice title must be between 3 and 180 characters.");
  if (description.length > 3000) throw new Error("Invoice description is too long.");
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error("Enter a valid three-letter currency code.");
  if (!Number.isFinite(subtotal) || subtotal <= 0 || subtotal > 999999999999) throw new Error("Enter a valid invoice amount.");
  if (!Number.isFinite(taxAmount) || taxAmount < 0 || taxAmount > 999999999999 || !Number.isInteger(subtotal*100) || !Number.isInteger(taxAmount*100)) throw new Error("Enter valid amounts with no more than two decimal places.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(issueDate) || (dueDate && (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || dueDate < issueDate))) throw new Error("Check the invoice and due dates.");
  if (!["draft", "pending_approval"].includes(status)) throw new Error("Choose draft or submit for owner approval.");
  const { supabase, userId } = await invoiceManagerContext();
  const payload = { client_user_id: clientUserId, project_id: projectIdValue || null, invoice_number: invoiceNumber, title, description: description || null, currency, subtotal, tax_amount: taxAmount, issue_date: issueDate, due_date: dueDate, status, issued_by: userId };
  const { error } = await supabase.from("client_invoices").insert(payload);
  if (error) {
    if (error.code === "23505") throw new Error("That invoice number already exists.");
    throw new Error(error.message || "Invoice could not be created.");
  }
  revalidatePath("/admin/invoices");
  revalidatePath("/portal");
}

export async function approveClientInvoice(formData: FormData) {
  const invoiceId = String(formData.get("invoiceId") || "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(invoiceId)) throw new Error("Invalid invoice reference.");
  const { supabase, userId, role } = await invoiceManagerContext();
  if (role !== "owner") throw new Error("Only the platform owner can approve and issue invoices.");
  const { data: invoice, error: fetchError } = await supabase.from("client_invoices").select("id,status").eq("id", invoiceId).maybeSingle();
  if (fetchError || !invoice) throw new Error("Invoice could not be found.");
  if (invoice.status !== "pending_approval") throw new Error("Only invoices awaiting owner approval can be issued.");
  const { error } = await supabase.from("client_invoices").update({ status: "sent", approved_by: userId, approved_at: new Date().toISOString() }).eq("id", invoiceId).eq("status", "pending_approval");
  if (error) throw new Error(error.message || "Invoice approval failed.");
  revalidatePath("/admin/invoices");
  revalidatePath("/portal");
}

export async function recordInvoicePayment(formData: FormData) {
  const invoiceId = String(formData.get("invoiceId") || "").trim();
  const amountPaid = Number(formData.get("amountPaid"));
  const paymentMethod = String(formData.get("paymentMethod") || "").trim();
  const paymentReference = String(formData.get("paymentReference") || "").trim();
  const paymentNotes = String(formData.get("paymentNotes") || "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(invoiceId)) throw new Error("Invalid invoice reference.");
  if (!Number.isFinite(amountPaid) || amountPaid < 0 || !Number.isInteger(amountPaid*100)) throw new Error("Enter a valid paid amount.");
  if (paymentMethod.length > 80 || paymentReference.length > 160 || paymentNotes.length > 2000) throw new Error("Payment details exceed the allowed length.");
  if (amountPaid <= 0) throw new Error("Enter a payment amount greater than zero.");
  if (!paymentMethod) throw new Error("Enter the payment method.");
  const { supabase, userId } = await invoiceManagerContext();
  const { data: invoice, error: fetchError } = await supabase.from("client_invoices")
    .select("id,total_amount,amount_paid,status").eq("id", invoiceId).maybeSingle();
  if (fetchError || !invoice) throw new Error("Invoice could not be found.");
  if (["draft", "pending_approval", "void"].includes(invoice.status)) throw new Error("Only owner-approved, issued invoices can receive payment records.");
  const balance = Number(invoice.total_amount) - Number(invoice.amount_paid);
  if (amountPaid > balance) throw new Error("Payment amount cannot exceed the remaining invoice balance.");
  const { error } = await supabase.from("invoice_payment_transactions").insert({
    invoice_id: invoiceId,
    amount: amountPaid,
    payment_method: paymentMethod,
    payment_reference: paymentReference || null,
    notes: paymentNotes || null,
    recorded_by: userId
  });
  if (error) {
    if (error.code === "23505") throw new Error("That payment reference has already been recorded for this invoice.");
    throw new Error(error.message || "Payment record could not be saved.");
  }
  revalidatePath("/admin/invoices");
  revalidatePath("/portal");
}


async function clientMessagingContext() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims as Record<string, unknown> | undefined;
  const metadata = claims?.app_metadata as Record<string, unknown> | undefined;
  const role = String(metadata?.role || "");
  if (error || !claims || !["client", "owner", "admin", "sales", "support"].includes(role)) {
    throw new Error("You are not authorised to use client messaging.");
  }
  return { supabase, userId: typeof claims.sub === "string" ? claims.sub : null, role };
}

export async function createClientConversation(formData: FormData) {
  const subject = String(formData.get("subject") || "").trim();
  const projectId = String(formData.get("projectId") || "").trim() || null;
  if (subject.length < 3 || subject.length > 180) throw new Error("Subject must be between 3 and 180 characters.");
  if (projectId && !/^[0-9a-f-]{36}$/i.test(projectId)) throw new Error("Choose a valid project.");
  const { supabase, userId, role } = await clientMessagingContext();
  if (!userId || role !== "client") throw new Error("Only an active client can start a conversation here.");
  const { data: conversation, error } = await supabase.from("client_conversations").insert({
    client_user_id: userId, project_id: projectId, subject
  }).select("id").single();
  if (error || !conversation) throw new Error(error?.message || "Conversation could not be created.");
  revalidatePath("/portal");
  revalidatePath("/admin/messages");
}

export async function sendClientMessage(formData: FormData) {
  const conversationId = String(formData.get("conversationId") || "").trim();
  const body = String(formData.get("body") || "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(conversationId)) throw new Error("Invalid conversation reference.");
  if (body.length < 1 || body.length > 5000) throw new Error("Message must be between 1 and 5,000 characters.");
  const { supabase, userId, role } = await clientMessagingContext();
  if (!userId) throw new Error("Sign in again to send a message.");
  const { error } = await supabase.from("client_messages").insert({
    conversation_id: conversationId, sender_user_id: userId, sender_role: role, body
  });
  if (error) throw new Error(error.message || "Message could not be sent.");
  revalidatePath("/portal");
  revalidatePath("/admin/messages");
}

export async function updateClientConversationStatus(formData: FormData) {
  const conversationId = String(formData.get("conversationId") || "").trim();
  const status = String(formData.get("status") || "");
  if (!/^[0-9a-f-]{36}$/i.test(conversationId)) throw new Error("Invalid conversation reference.");
  if (!["open", "waiting", "resolved", "closed"].includes(status)) throw new Error("Choose a valid conversation status.");
  const { supabase, role } = await clientMessagingContext();
  if (!["owner", "admin", "sales", "support"].includes(role)) throw new Error("Only Aderova staff can update conversation status.");
  const { error } = await supabase.from("client_conversations").update({ status }).eq("id", conversationId);
  if (error) throw new Error(error.message || "Conversation status could not be updated.");
  revalidatePath("/admin/messages");
  revalidatePath("/portal");
}


async function clientAccountManagerContext() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims as Record<string, unknown> | undefined;
  const metadata = claims?.app_metadata as Record<string, unknown> | undefined;
  const role = String(metadata?.role || "");
  if (error || !claims || !["owner", "admin"].includes(role)) {
    throw new Error("Only the platform owner or an admin can manage client accounts.");
  }
  return { supabase };
}

export async function updateClientAccount(formData: FormData) {
  const userId = String(formData.get("userId") || "").trim();
  const displayName = String(formData.get("displayName") || "").trim();
  const companyName = String(formData.get("companyName") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const status = String(formData.get("status") || "");
  if (!/^[0-9a-f-]{36}$/i.test(userId)) throw new Error("Invalid client account reference.");
  if (displayName.length < 2 || displayName.length > 120) throw new Error("Client name must be between 2 and 120 characters.");
  if (companyName.length > 160 || phone.length > 40) throw new Error("Company name or phone number is too long.");
  if (!["pending", "active", "suspended"].includes(status)) throw new Error("Choose a valid account status.");
  const { supabase } = await clientAccountManagerContext();
  const { error } = await supabase.from("client_profiles").update({
    display_name: displayName,
    company_name: companyName || null,
    phone: phone || null,
    status
  }).eq("user_id", userId);
  if (error) throw new Error(error.message || "Client account could not be updated.");
  revalidatePath("/admin/clients");
  revalidatePath("/admin/projects");
  revalidatePath("/admin/invoices");
  revalidatePath("/portal");
}


export async function inviteClientAccount(formData: FormData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const displayName = String(formData.get("displayName") || "").trim();
  const companyName = String(formData.get("companyName") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error("Enter a valid client email address.");
  if (displayName.length < 2 || displayName.length > 120) throw new Error("Client name must be between 2 and 120 characters.");
  if (companyName.length > 160 || phone.length > 40) throw new Error("Company name or phone number is too long.");

  await clientAccountManagerContext();
  const { createClient } = await import("@supabase/supabase-js");
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!supabaseUrl || !serviceRoleKey || !siteUrl) throw new Error("Client invitations are not configured. Set the server-only Supabase service role key and public site URL in the deployment environment.");
  let redirectTo: string;
  try {
    const origin = new URL(siteUrl);
    if (origin.protocol !== "https:" && origin.hostname !== "localhost") throw new Error("Invalid site URL.");
    redirectTo = new URL("/auth/callback?next=%2Fportal", origin).toString();
  } catch {
    throw new Error("The configured public site URL is invalid.");
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo,
    data: { full_name: displayName, company_name: companyName || null, phone: phone || null }
  });
  if (error || !data.user) {
    if (error?.message.toLowerCase().includes("already") || error?.code === "email_exists") throw new Error("This email already has an account or invitation. Find the existing profile and manage it there.");
    throw new Error(error?.message || "The invitation could not be created.");
  }

  const { error: profileError } = await admin.from("client_profiles").upsert({
    user_id: data.user.id, display_name: displayName, company_name: companyName || null,
    phone: phone || null, status: "pending"
  }, { onConflict: "user_id" });
  if (profileError) throw new Error("The invitation was created, but the client profile could not be saved. Do not resend; reconcile this email in Supabase before retrying.");

  revalidatePath("/admin/clients");
  revalidatePath("/admin/projects");
  revalidatePath("/admin/invoices");
}
