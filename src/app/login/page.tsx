"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  Scissors,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";

export default function LoginPage() {
  const router = useRouter();
  const [needsInitialSetup, setNeedsInitialSetup] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(true);

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function checkStatus() {
      try {
        const res = await fetch("/api/auth/status", { cache: "no-store" });
        const json = await res.json();
        if (!active) return;

        if (!json.authEnabled) {
          router.replace("/");
          return;
        }
        if (json.authenticated && json.staff) {
          router.replace(json.staff.role === "barber" ? "/agenda" : "/");
          return;
        }

        setNeedsInitialSetup(Boolean(json.needsInitialSetup));
      } catch {
        // Mostrar formulario de ingreso por defecto
      } finally {
        if (active) setLoadingStatus(false);
      }
    }
    void checkStatus();
    return () => {
      active = false;
    };
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const endpoint = needsInitialSetup
        ? "/api/auth/setup"
        : "/api/auth/login";
      const payload = needsInitialSetup
        ? { fullName, username, password }
        : { username, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (!res.ok) {
        toast.error(json.error ?? "No se pudo iniciar sesión");
        return;
      }

      toast.success(
        needsInitialSetup
          ? `¡Cuenta creada! Bienvenido, ${json.staff?.fullName ?? username}`
          : `Bienvenido, ${json.staff?.fullName ?? username}`
      );

      const isBarber = json.staff?.role === "barber";
      const params = new URLSearchParams(window.location.search);
      const next = params.get("next");
      const safeNext =
        next && next.startsWith("/") && !next.startsWith("//") ? next : null;

      const destination = isBarber
        ? safeNext === "/clientes"
          ? "/clientes"
          : "/agenda"
        : (safeNext ?? "/");

      router.replace(destination);
      router.refresh();
    } catch {
      toast.error("Error de conexión con el servidor");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-obsidian text-sand flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-brass text-obsidian flex items-center justify-center mx-auto shadow-lg shadow-brass/20">
            <Scissors className="w-6 h-6" />
          </div>
          <h1 className="text-3xl font-bold text-sand">Barber Club</h1>
          <p className="text-sm text-stone-400">
            Acceso exclusivo para el equipo de la barbería
          </p>
        </div>

        <div className="booking-panel-enter bg-charcoal border border-espresso rounded-2xl p-6 sm:p-7 space-y-5">
          {loadingStatus ? (
            <div className="py-10 flex flex-col items-center gap-3 text-stone-400">
              <Loader2 className="w-6 h-6 animate-spin text-brass" />
              <p className="text-sm">Verificando acceso...</p>
            </div>
          ) : (
            <>
              {needsInitialSetup ? (
                <div className="rounded-xl bg-brass/10 border border-brass/30 p-3.5 flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-brass-light shrink-0 mt-0.5" />
                  <div className="text-xs text-stone-300 space-y-0.5">
                    <p className="font-semibold text-brass-light">
                      Primera configuración — Creá tu cuenta de Dueño
                    </p>
                    <p>
                      Elegí un nombre de usuario y contraseña para proteger el
                      panel. Después podrás crear usuarios para tus barberos
                      desde Configuración.
                    </p>
                  </div>
                </div>
              ) : (
                <div>
                  <h2 className="text-lg font-semibold text-sand">
                    Iniciar sesión
                  </h2>
                  <p className="text-xs text-stone-400 mt-0.5">
                    Ingresá con tu nombre de usuario y contraseña.
                  </p>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {needsInitialSetup && (
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-stone-300">
                      Nombre completo
                    </span>
                    <input
                      type="text"
                      required
                      autoComplete="name"
                      placeholder="Ej: Tobías Obregón"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full bg-obsidian border border-espresso focus:border-brass focus:outline-none rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-sand"
                    />
                  </label>
                )}

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-stone-300">
                    Nombre de usuario
                  </span>
                  <input
                    type="text"
                    required
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoComplete="username"
                    placeholder="Ej: tobias"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full bg-obsidian border border-espresso focus:border-brass focus:outline-none rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-sand"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-stone-300">
                    Contraseña
                  </span>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={needsInitialSetup ? 4 : 1}
                      autoComplete={
                        needsInitialSetup ? "new-password" : "current-password"
                      }
                      placeholder={
                        needsInitialSetup
                          ? "Mínimo 4 caracteres"
                          : "Tu contraseña"
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-obsidian border border-espresso focus:border-brass focus:outline-none rounded-xl pl-3.5 pr-11 py-2.5 text-base sm:text-sm text-sand"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-stone-400 hover:text-sand"
                      aria-label={
                        showPassword ? "Ocultar contraseña" : "Ver contraseña"
                      }
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-brass hover:bg-brass-light disabled:opacity-60 text-obsidian font-semibold text-sm transition-[transform,background-color] duration-150 active:scale-[0.98]"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : needsInitialSetup ? (
                    <UserPlus className="w-4 h-4" />
                  ) : (
                    <LogIn className="w-4 h-4" />
                  )}
                  {submitting
                    ? "Ingresando..."
                    : needsInitialSetup
                      ? "Crear usuario y entrar"
                      : "Ingresar al Panel"}
                </button>
              </form>
            </>
          )}
        </div>

        <div className="text-center">
          <Link
            href="/reservar"
            className="text-xs text-stone-400 hover:text-brass-light transition-colors"
          >
            ¿Sos cliente? Reservá tu turno online acá →
          </Link>
        </div>
      </div>
    </div>
  );
}
