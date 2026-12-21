import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export async function GET(request: NextRequest) {
  const code=request.nextUrl.searchParams.get("code");
  const requestedNext=request.nextUrl.searchParams.get("next");
  const allowed=(value:string|null)=>!!value&&(value==="/admin"||value.startsWith("/admin/")||value==="/portal"||value.startsWith("/portal/"))&&!value.startsWith("//");
  const next=allowed(requestedNext)?requestedNext!:"/admin";
  if(code){const supabase=await createSupabaseServerClient();const {error}=await supabase.auth.exchangeCodeForSession(code);if(!error)return NextResponse.redirect(new URL(next,request.url));}
  return NextResponse.redirect(new URL(next.startsWith("/portal")?"/client/login?error=link-expired":"/admin/login?error=link-expired",request.url));
}