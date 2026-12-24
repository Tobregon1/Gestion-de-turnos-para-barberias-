import { NextResponse } from "next/server";
import { createClient, isSupabaseAuthConfigured } from "@/lib/supabase/server";

export async function POST() {
  if (isSupabaseAuthConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  return NextResponse.json({ ok: true });
}
