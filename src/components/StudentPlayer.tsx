"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, CheckCircle2, ChevronDown, ChevronUp, Loader2 } from "lucide-react";

interface StudentPlayerProps {
  slug: string;
  project: {
    title: string;
    subject: string | null;
    gradeLevel: string | null;
    requireStudentInfo: boolean;
  };
  wrappedHtml: string;
}

interface StoredSession {
  sessionToken: string;
  studentName: string;
  studentClass: string;
}

export function StudentPlayer({ slug, project, wrappedHtml }: StudentPlayerProps) {
  const storageKey = `ajar_student_${slug}`;
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const [session, setSession] = useState<StoredSession | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [studentName, setStudentName] = useState("");
  const [studentClass, setStudentClass] = useState("");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const [saveStatus, setSaveStatus] = useState<string>("");
  const [barCollapsed, setBarCollapsed] = useState(false);

  async function startSession(name: string, kelas: string) {
    const res = await fetch(`/api/public/p/${slug}/submissions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "start",
        studentName: name,
        studentClass: kelas,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Gagal memulai sesi belajar.");
    }
    const created: StoredSession = {
      sessionToken: data.submission.sessionToken,
      studentName: data.submission.studentName,
      studentClass: data.submission.studentClass || "",
    };
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(created));
    } catch {
      // ignore storage errors
    }
    setSession(created);
  }

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const cached = sessionStorage.getItem(storageKey);
        if (cached) {
          const parsed = JSON.parse(cached) as StoredSession;
          if (parsed.sessionToken) {
            if (active) {
              setSession(parsed);
              setInitializing(false);
            }
            return;
          }
        }
      } catch {
        // ignore
      }

      if (!project.requireStudentInfo) {
        try {
          await startSession("Siswa", "");
        } catch (err) {
          if (active) {
            setError(err instanceof Error ? err.message : "Gagal memuat sesi.");
          }
        }
      }
      if (active) setInitializing(false);
    }
    init();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, project.requireStudentInfo]);

  useEffect(() => {
    if (!session) return;

    async function handleMessage(event: MessageEvent) {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const msg = event.data;
      if (!msg || msg.source !== "ajar-edubridge" || !session) return;

      if (msg.action === "progress") {
        setSaveStatus("Menyimpan progres...");
        try {
          const res = await fetch(`/api/public/p/${slug}/submissions`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "progress",
              sessionToken: session.sessionToken,
              progress: Number(msg.payload?.progress ?? 0),
            }),
          });
          if (res.ok) {
            setSaveStatus("Progres tersimpan");
          }
        } catch {
          setSaveStatus("");
        }
      } else if (msg.action === "result") {
        setSaveStatus("Menyimpan skor...");
        try {
          const res = await fetch(`/api/public/p/${slug}/submissions`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "result",
              sessionToken: session.sessionToken,
              score: msg.payload?.score ?? null,
              maxScore: msg.payload?.maxScore ?? null,
              progress: Number(msg.payload?.progress ?? 100),
              completed: msg.payload?.completed !== false,
              summary: msg.payload?.summary ?? null,
              details: msg.payload?.details ?? null,
            }),
          });
          if (res.ok) {
            setSaveStatus("Skor tersimpan otomatis ✓");
          }
        } catch {
          setSaveStatus("Gagal menyimpan skor");
        }
      }
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [session, slug]);

  async function handleStartSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (studentName.trim().length < 2) {
      setError("Mohon isi nama lengkap minimal 2 karakter.");
      return;
    }
    setStarting(true);
    try {
      await startSession(studentName.trim(), studentClass.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memulai pembelajaran.");
    } finally {
      setStarting(false);
    }
  }

  if (initializing) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#FAF9F5]">
        <Loader2 className="h-7 w-7 animate-spin text-[#0F766E]" aria-label="Memuat pembelajaran" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#FAF9F5] px-4 py-10">
        <div className="w-full max-w-md rounded-2xl border border-[#E7E5E0] bg-white p-6 shadow-sm sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0F766E] text-white">
            <BookOpen className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {project.subject && (
              <span className="rounded-full bg-[#F0FDFA] px-2.5 py-0.5 text-xs font-semibold text-[#0F766E]">
                {project.subject}
              </span>
            )}
            {project.gradeLevel && (
              <span className="rounded-full bg-[#F3F1EB] px-2.5 py-0.5 text-xs font-semibold text-[#57534E]">
                {project.gradeLevel}
              </span>
            )}
          </div>
          <h1 className="mt-3 text-xl font-bold text-[#1C1917]">{project.title}</h1>
          <p className="mt-1.5 text-sm text-[#57534E]">
            Isi nama dan kelas Anda agar progres serta skor otomatis tercatat untuk guru.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleStartSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="student-name"
                className="mb-1.5 block text-sm font-semibold text-[#1C1917]"
              >
                Nama Lengkap <span className="text-red-600">*</span>
              </label>
              <input
                id="student-name"
                type="text"
                required
                autoComplete="name"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Contoh: Budi Santoso"
                className="w-full rounded-xl border border-[#D6D3CB] px-3.5 py-2.5 text-[#1C1917] placeholder:text-[#A8A29E]"
              />
            </div>

            <div>
              <label
                htmlFor="student-class"
                className="mb-1.5 block text-sm font-semibold text-[#1C1917]"
              >
                Kelas
              </label>
              <input
                id="student-class"
                type="text"
                value={studentClass}
                onChange={(e) => setStudentClass(e.target.value)}
                placeholder="Contoh: VII-A"
                className="w-full rounded-xl border border-[#D6D3CB] px-3.5 py-2.5 text-[#1C1917] placeholder:text-[#A8A29E]"
              />
            </div>

            <button
              type="submit"
              disabled={starting}
              className="w-full min-h-12 rounded-xl bg-[#0F766E] px-4 py-3 text-sm font-bold text-white hover:bg-[#115E59] disabled:opacity-60"
            >
              {starting ? "Membuka Materi..." : "Mulai Belajar Sekarang"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col bg-white">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[#E7E5E0] bg-[#FAF9F5] px-3 py-1.5 sm:px-4">
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen className="h-4 w-4 shrink-0 text-[#0F766E]" aria-hidden="true" />
          {!barCollapsed && (
            <div className="flex items-center gap-2 min-w-0">
              <span className="truncate text-xs font-bold text-[#1C1917] sm:text-sm">
                {project.title}
              </span>
              {project.requireStudentInfo && (
                <span className="hidden truncate text-xs text-[#78716C] sm:inline">
                  · {session.studentName}
                  {session.studentClass ? ` (${session.studentClass})` : ""}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {saveStatus && (
            <span
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1 rounded-full bg-[#F0FDFA] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F766E]"
            >
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              {saveStatus}
            </span>
          )}
          <button
            type="button"
            onClick={() => setBarCollapsed((v) => !v)}
            aria-label={barCollapsed ? "Perluas bilah atas" : "Perkecil bilah atas"}
            className="rounded-lg p-1 text-[#78716C] hover:bg-[#E7E5E0]"
          >
            {barCollapsed ? (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      <iframe
        ref={iframeRef}
        title={project.title}
        sandbox="allow-scripts allow-forms allow-modals allow-popups"
        referrerPolicy="no-referrer"
        srcDoc={wrappedHtml}
        className="min-h-0 w-full flex-1 border-0 bg-white"
      />
    </div>
  );
}
