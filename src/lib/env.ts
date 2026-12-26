export function getDatabaseUrl(): string {
  const candidates = [
    process.env.DATABASE_URL,
    process.env.POSTGRES_PRISMA_URL,
    process.env.POSTGRES_URL,
    process.env.SUPABASE_DB_URL,
  ];

  for (const raw of candidates) {
    const trimmed = raw?.trim();
    if (!trimmed) continue;
    // Tolerar si se pegó accidentalmente "DATABASE_URL=postgresql://..." en el valor de Vercel
    const cleaned = trimmed
      .replace(/^["']|["']$/g, "")
      .replace(/^[A-Z0-9_]+=(?=postgres(?:ql)?:\/\/)/i, "");
    if (cleaned) return cleaned;
  }

  return "";
}

export function getAuthSessionSecret(): string {
  return (
    process.env.AUTH_SESSION_SECRET?.trim() || getDatabaseUrl()
  );
}
