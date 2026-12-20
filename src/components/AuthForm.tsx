"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BookOpen, Eye, EyeOff, ShieldCheck } from "lucide-react";

interface AuthFormProps {
  mode: "login" | "register";
  appName: string;
  registrationMode: "OPEN" | "INVITE_ONLY";
  googleOAuthEnabled: boolean;
  isFirstUser: boolean;
  initialError?: string;
}

export function AuthForm({
  mode,
  appName,
  registrationMode,
  googleOAuthEnabled,
  isFirstUser,
  initialError,
}: AuthFormProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(initialError || "");

  useEffect(() => {
    if (initialError) setError(initialError);
  }, [initialError]);

  const needsInvite = mode === "register" && !isFirstUser && registrationMode === "INVITE_ONLY";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : { name, email, password, inviteCode: inviteCode || undefined };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Terjadi kesalahan. Periksa kembali data Anda.");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Koneksi ke server gagal. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Link href="/" className="inline-flex items-center gap-2.5 text-[#1C1917]">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0F766E] text-white shadow-sm">
              <BookOpen className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="text-2xl font-bold tracking-tight">{appName}</span>
          </Link>
          <p className="mt-2 text-sm text-[#57534E]">
            {mode === "login"
              ? "Masuk ke dashboard guru untuk membuat dan mengelola media interaktif."
              : "Buat akun guru untuk mulai mengubah RPP menjadi web interaktif."}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E7E5E0] bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-xl font-bold text-[#1C1917]">
            {mode === "login" ? "Masuk ke Akun Guru" : "Daftar Akun Baru"}
          </h1>

          {mode === "register" && isFirstUser && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <span>
                Ini adalah akun pertama di server ini dan akan otomatis menjadi{" "}
                <strong>Administrator</strong>.
              </span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === "register" && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="mb-1.5 block text-sm font-semibold text-[#1C1917]"
                >
                  Nama Lengkap <span className="text-red-600">*</span>
                </label>
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Ibu Siti Rahma"
                  className="w-full rounded-xl border border-[#D6D3CB] bg-white px-3.5 py-2.5 text-[#1C1917] placeholder:text-[#A8A29E]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-sm font-semibold text-[#1C1917]"
              >
                Email <span className="text-red-600">*</span>
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                required
                autoComplete={mode === "login" ? "username" : "email"}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@sekolah.sch.id"
                className="w-full rounded-xl border border-[#D6D3CB] bg-white px-3.5 py-2.5 text-[#1C1917] placeholder:text-[#A8A29E]"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1.5 block text-sm font-semibold text-[#1C1917]"
              >
                Password <span className="text-red-600">*</span>
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={mode === "register" ? 8 : 1}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  aria-describedby={mode === "register" ? "password-hint" : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "register" ? "Minimal 8 karakter" : "Masukkan password"}
                  className="w-full rounded-xl border border-[#D6D3CB] bg-white px-3.5 py-2.5 pr-11 text-[#1C1917] placeholder:text-[#A8A29E]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-[#78716C] hover:text-[#1C1917]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {mode === "register" && (
                <p id="password-hint" className="mt-1 text-xs text-[#78716C]">
                  Gunakan minimal 8 karakter kombinasi huruf dan angka.
                </p>
              )}
            </div>

            {needsInvite && (
              <div>
                <label
                  htmlFor="auth-invite"
                  className="mb-1.5 block text-sm font-semibold text-[#1C1917]"
                >
                  Kode Undangan Guru <span className="text-red-600">*</span>
                </label>
                <input
                  id="auth-invite"
                  name="inviteCode"
                  type="text"
                  required
                  autoCorrect="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="GURU-XXXXXX"
                  className="w-full rounded-xl border border-[#D6D3CB] bg-white px-3.5 py-2.5 font-mono text-[#1C1917] placeholder:text-[#A8A29E]"
                />
                <p className="mt-1 text-xs text-[#78716C]">
                  Pendaftaran guru dibatasi Admin. Minta kode undangan kepada pengelola sekolah.
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-11 rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#115E59] disabled:opacity-60"
            >
              {submitting
                ? "Memproses..."
                : mode === "login"
                ? "Masuk ke Dashboard"
                : "Daftar Sekarang"}
            </button>
          </form>

          {googleOAuthEnabled && (
            <div className="mt-5">
              <div className="relative flex items-center py-2">
                <div className="flex-grow border-t border-[#E7E5E0]" />
                <span className="mx-3 shrink text-xs text-[#78716C]">atau</span>
                <div className="flex-grow border-t border-[#E7E5E0]" />
              </div>
              <a
                href={
                  needsInvite && inviteCode
                    ? `/api/auth/google?inviteCode=${encodeURIComponent(inviteCode)}`
                    : "/api/auth/google"
                }
                className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#D6D3CB] bg-white px-4 py-2.5 text-sm font-semibold text-[#1C1917] hover:bg-[#FAF9F5]"
              >
                Lanjutkan dengan Google
              </a>
            </div>
          )}

          <p className="mt-6 text-center text-sm text-[#57534E]">
            {mode === "login" ? (
              <>
                Belum punya akun?{" "}
                <Link href="/register" className="font-semibold text-[#0F766E] hover:underline">
                  Daftar di sini
                </Link>
              </>
            ) : (
              <>
                Sudah punya akun?{" "}
                <Link href="/login" className="font-semibold text-[#0F766E] hover:underline">
                  Masuk
                </Link>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
