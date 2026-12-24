"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Loader2,
  Lock,
  LogIn,
  Scissors,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { createClient, isSupabaseAuthConfigured } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "setup">("login");
  const [needsInitialSetup, setNeedsInitialSetup] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [unauthorizedEmail, setUnauthorizedEmail] = useState<string | null>(
    null
  );

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(
    null
  );

  useEffect(() => {
    let active = true;
    async function checkStatus() {
      try {
        const res = await fetch("/api/auth/status", { cache: "no-store" });
        const json = await res.json();
        if (!active) return;

        if (!json.authConfigured) {
          router.replace("/");
          return;
        }

        if (json.authenticated && json.staff) {
          router.replace("/");
          return;
        }

        if (json.authenticated && !json.staff) {
          setUnauthorizedEmail(json.email ?? "tu cuenta");
        }

        if (json.needsInitialSetup) {
          setNeedsInitialSetup(true);
          setMode("setup");
        }
      } catch {
        // Ignorar fallo inicial y mostrar login
      } finally {
        if (active) setLoadingStatus(false);
      }
    }
    void checkStatus();
    return () => {
      active = false;
    };
  }, [router]);

  const handleSignOutUnauthorized = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUnauthorizedEmail(null);
    toast.info("Sesión cerrada");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseAuthConfigured()) {
      router.replace("/");
      return;
    }

    setSubmitting(true);
    setConfirmationMessage(null);

    try {
      const supabase = createClient();

      if (mode === "setup") {
        if (fullName.trim().length < 2) {
          toast.error("Ingresá tu nombre completo");
          setSubmitting(false);
          return;
        }
        if (password.length < 6) {
          toast.error("La contraseña debe tener al menos 6 caracteres");
          setSubmitting(false);
          return;
        }

        const { data, error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: {
            data: { full_name: fullName.trim() },
          },
        });

        if (error) {
          toast.error(error.message);
          return;
        }

        if (data.session) {
          // Verificar que el servidor asigne el rol de admin inicial
          const statusRes = await fetch("/api/auth/status", {
            cache: "no-store",
          });
          const statusJson = await statusRes.json();
          if (statusJson.staff) {
            toast.success("Cuenta de administrador creada correctamente");
            router.replace("/");
            router.refresh();
            return;
          }
        }

        setConfirmationMessage(
          "Te enviamos un correo de confirmación de Supabase. Confirmá tu email y luego iniciá sesión acá: al entrar por primera vez quedarás registrado como Dueño (Admin)."
        );
        setMode("login");
        toast.success("Cuenta creada. Revisá tu email para confirmar.");
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) {
        toast.error(
          error.message.includes("Invalid login credentials")
            ? "Email o contraseña incorrectos"
            : error.message
        );
        return;
      }

      const statusRes = await fetch("/api/auth/status", { cache: "no-store" });
      const statusJson = await statusRes.json();

      if (!statusJson.staff) {
        setUnauthorizedEmail(statusJson.email ?? email);
        toast.error("Tu usuario no está autorizado en esta barbería");
        return;
      }

      toast.success(`Bienvenido, ${statusJson.staff.fullName}`);
      const params = new URLSearchParams(window.location.search);
      const next = params.get("next");
      router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/");
      router.refresh();
    } catch {
      toast.error("No pudimos conectar con Supabase Auth");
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

        <div className="bg-charcoal border border-espresso rounded-2xl p-6 sm:p-7 space-y-5">
          {loadingStatus ? (
            <div className="py-10 flex flex-col items-center gap-3 text-stone-400">
              <Loader2 className="w-6 h-6 animate-spin text-brass" />
              <p className="text-sm">Verificando sesión...</p>
            </div>
          ) : unauthorizedEmail ? (
            <div className="space-y-4 text-center py-2">
              <div className="w-12 h-12 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-semibold text-sand">
                  Cuenta sin acceso habilitado
                </h2>
                <p className="text-sm text-stone-400">
                  Iniciaste sesión como{" "}
                  <span className="text-sand font-medium">
                    {unauthorizedEmail}
                  </span>
                  , pero aún no figurás en el equipo autorizado. Pedile al dueño
                  que habilite tu correo desde{" "}
                  <span className="text-brass-light">Configuración → Equipo</span>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleSignOutUnauthorized()}
                className="w-full py-2.5 rounded-xl bg-espresso hover:bg-stone-800 text-sand text-sm font-medium transition-colors"
              >
                Cerrar sesión y probar otra cuenta
              </button>
            </div>
          ) : (
            <>
              {needsInitialSetup && (
                <div className="rounded-xl bg-brass/10 border border-brass/30 p-3.5 flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-brass-light shrink-0 mt-0.5" />
                  <div className="text-xs text-stone-300 space-y-0.5">
                    <p className="font-semibold text-brass-light">
                      Primera configuración del sistema
                    </p>
                    <p>
                      Creá la cuenta del dueño para proteger el panel
                      administrativo y gestionar barberos.
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5 bg-obsidian p-1 rounded-xl border border-espresso">
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                    mode === "login"
                      ? "bg-brass text-obsidian"
                      : "text-stone-400 hover:text-sand"
                  }`}
                >
                  Iniciar sesión
                </button>
                <button
                  type="button"
                  onClick={() => setMode("setup")}
                  className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                    mode === "setup"
                      ? "bg-brass text-obsidian"
                      : "text-stone-400 hover:text-sand"
                  }`}
                >
                  {needsInitialSetup ? "Crear Admin" : "Registrar barbero"}
                </button>
              </div>

              {confirmationMessage && (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 text-xs text-emerald-300 leading-relaxed">
                  {confirmationMessage}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === "setup" && (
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
                    Correo electrónico
                  </span>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="dueño@barberclub.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-obsidian border border-espresso focus:border-brass focus:outline-none rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-sand"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-stone-300">
                    Contraseña
                  </span>
                  <input
                    type="password"
                    required
                    minLength={6}
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    placeholder="Mínimo 6 caracteres"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-obsidian border border-espresso focus:border-brass focus:outline-none rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-sand"
                  />
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-brass hover:bg-brass-light disabled:opacity-60 text-obsidian font-semibold text-sm transition-[transform,background-color] duration-150 active:scale-[0.98]"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : mode === "setup" ? (
                    <UserPlus className="w-4 h-4" />
                  ) : (
                    <LogIn className="w-4 h-4" />
                  )}
                  {submitting
                    ? "Procesando..."
                    : mode === "setup"
                      ? needsInitialSetup
                        ? "Crear cuenta de Dueño"
                        : "Registrarme con email habilitado"
                      : "Ingresar al Panel"}
                </button>
              </form>

              {mode === "setup" && !needsInitialSetup && (
                <p className="text-[11px] text-stone-400 text-center">
                  Para barberos: el dueño primero debe agregar tu email en{" "}
                  <span className="text-sand">Configuración → Equipo</span>.
                </p>
              )}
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
