"use server";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function markNotificationRead(formData: FormData) {
  const id = String(formData.get("notificationId") || "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Invalid notification.");
  const supabase = await createSupabaseServerClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = (auth?.claims as Record<string, unknown> | undefined)?.sub;
  if (authError || typeof userId !== "string") throw new Error("Sign in to manage notifications.");
  const { error } = await supabase.from("user_notifications").update({ read_at: new Date().toISOString() }).eq("id", id).eq("recipient_user_id", userId);
  if (error) throw new Error(error.message || "Notification could not be marked as read.");
  revalidatePath("/portal");
  revalidatePath("/admin");
  revalidatePath("/admin/messages");
}

export async function markAllNotificationsRead() {
  const supabase = await createSupabaseServerClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = (auth?.claims as Record<string, unknown> | undefined)?.sub;
  if (authError || typeof userId !== "string") throw new Error("Sign in to manage notifications.");
  const { error } = await supabase.from("user_notifications").update({ read_at: new Date().toISOString() }).eq("recipient_user_id", userId).is("read_at", null);
  if (error) throw new Error(error.message || "Notifications could not be updated.");
  revalidatePath("/portal");
  revalidatePath("/admin");
  revalidatePath("/admin/messages");
}
