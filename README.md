# Barber Club — Sistema de Gestión para Barberías

Base profesional lista para importar en **Antigravity** y continuar el desarrollo, replicando el mismo stack moderno de tu sistema femenino pero adaptado a barberías y peluquerías masculinas.

## Stack Tecnológico
- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript estricto
- **Estilos:** Tailwind CSS v4 con tokens de diseño cálidos/masculinos (`Playfair Display` + `Plus Jakarta Sans` vía `next/font/google`)
- **Estado y validación:** Zustand + Zod (validación compartida entre UI y API)
- **Visualización y UX:** Recharts, Lucide React y Sonner (notificaciones)
- **Base de datos (lista para nube):** Drizzle ORM + PostgreSQL (`pg`), preparado para **Supabase**, **Neon** o PostgreSQL estándar, con fallback automático a `LocalStorage` si todavía no configuraste `DATABASE_URL`.

## Estructura del Proyecto
```text
src/
├── app/
│   ├── layout.tsx
│   ├── page.tsx
│   ├── agenda/page.tsx
│   ├── clientes/page.tsx
│   ├── barberos/page.tsx
│   ├── servicios/page.tsx
│   ├── caja/page.tsx
│   └── api/
│       ├── health/route.ts
│       ├── bootstrap/route.ts
│       ├── barbers/route.ts
│       ├── services/route.ts
│       ├── clients/route.ts
│       ├── appointments/route.ts
│       ├── appointments/[id]/route.ts
│       └── cash-movements/route.ts
├── components/
│   ├── Sidebar.tsx
│   ├── StoreHydrator.tsx
│   └── RevenueChart.tsx
├── db/
│   ├── index.ts
│   └── schema.ts
├── lib/
│   ├── serializers.ts
│   ├── validations.ts
│   └── utils.ts
└── store/
    └── useBarberStore.ts
supabase/
└── schema.sql
scripts/
└── seed.mjs
```

## Cómo arrancar en Antigravity
1. Instalá dependencias:
   ```bash
   npm install
   ```
2. Corré en desarrollo (funciona al instante con `LocalStorage` si no hay `DATABASE_URL`):
   ```bash
   npm run dev
   ```
3. Para conectar **Supabase / PostgreSQL**:
   - Copiá `.env.local.example` a `.env.local` y pegá tu `DATABASE_URL` (desde Supabase Dashboard → **Connect → Session pooler** o **Transaction pooler**), `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
   - Aplicá el esquema, índices, RLS y datos iniciales en Supabase:
     ```bash
     npm run db:seed
     ```
     (O alternativamente `npm run db:push` para sincronizar con Drizzle Kit).
