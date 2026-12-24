# Barber Club — Sistema de Gestión y Reservas para Barberías

Sistema full-stack profesional para barberías construido con **Next.js 15 (App Router)**, **React 19**, **TypeScript estricto**, **Tailwind CSS v4**, **Drizzle ORM** y **Supabase (PostgreSQL + Auth)**.

## Funcionalidades
- **Panel administrativo protegido con usuario y contraseña (`Dueño / Admin` y `Barbero`):** login en `/login` con contraseñas hasheadas (`scrypt`) en `staff_profiles` de Supabase y cookies de sesión firmadas (`HttpOnly`). El dueño crea usuarios y cambia claves para sus barberos desde `/configuracion`.
- **Portal público de reservas online (`/reservar`):** flujo en 4 pasos (Servicio → Barbero o cualquiera disponible → Fecha/Horario en vivo → Datos) con comprobante digital, descarga `.ics`, link a WhatsApp y bloqueo transaccional anti-doble reserva.
- **Autogestión del cliente (`/reservar/turno/[token]`):** consulta de estado, descarga de calendario, reprogramación y cancelación respetando la anticipación configurada.
- **Horarios configurables (corrido o turno cortado) + bloqueos/francos (`/configuracion`):** franjas múltiples por día, feriados globales y descansos por barbero en Supabase.
- **Agenda completa (`/agenda`):** crear, confirmar, reprogramar, cancelar y cobrar sumando **productos extras** (descuenta stock y registra ingresos en Caja descontando señas ya pagadas).
- **Clientes con ficha e historial (`/clientes`) + Alertas de retorno (`/`):** búsqueda, edición, historial completo de visitas y alertas de clientes con más de 25 días sin volver.
- **Barberos, Servicios y Productos (`/barberos`, `/servicios`):** CRUD completo, pausar/reactivar y control de stock.
- **Caja Diaria (`/caja`) y Comisiones (`/comisiones`):** filtro por período, desglose por medio de pago, exportación CSV para Excel y liquidación automática de comisiones por barbero.
- **Señas online con Mercado Pago (opcional):** Checkout Pro + webhook `/api/webhooks/mercadopago` para confirmar turnos y acreditar señas en Caja automáticamente.
- **PWA instalable:** manifest (`/manifest.webmanifest`), íconos adaptativos y ajustes táctiles para celulares.

## Cómo arrancar
1. Instalá dependencias:
   ```bash
   npm install
   ```
2. Copiá `.env.local.example` a `.env.local` y configurá:
   - `DATABASE_URL` (Supabase Transaction o Session Pooler)
   - `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - Opcional: `MERCADOPAGO_ACCESS_TOKEN` y `NEXT_PUBLIC_APP_URL`
3. Aplicá el esquema, índices, seguridad RLS y datos iniciales en Supabase:
   ```bash
   npm run db:seed
   ```
4. Corré en desarrollo:
   ```bash
   npm run dev
   ```
   - Panel interno: `http://localhost:3000/` (te pedirá crear tu cuenta inicial de Dueño en `/login`).
   - Portal para clientes: `http://localhost:3000/reservar`.
