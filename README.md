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
│       └── appointments/route.ts
├── components/
│   ├── Sidebar.tsx
│   └── RevenueChart.tsx
├── db/
│   ├── index.ts
│   └── schema.ts
├── lib/
│   ├── validations.ts
│   └── utils.ts
└── store/
    └── useBarberStore.ts
```

## Cómo arrancar en Antigravity
1. Descomprimí el ZIP y abrí la carpeta `barberia-pro-system` en Antigravity.
2. Instalá dependencias:
   ```bash
   npm install
   ```
3. Corré en desarrollo (funciona al instante con `LocalStorage` sin configurar nada):
   ```bash
   npm run dev
   ```
4. Cuando quieras conectar **Supabase / PostgreSQL**:
   - Copiá `.env.local.example` a `.env.local` y pegá tu `DATABASE_URL`.
   - Empujá el esquema a PostgreSQL con Drizzle:
     ```bash
     npm run db:push
     ```
