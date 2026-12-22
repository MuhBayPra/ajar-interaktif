import { GoogleGenAI } from "@google/genai";
import { extractHtmlDocument } from "@/lib/sandbox/edubridge";
import {
  buildGenerateUserPrompt,
  buildReviseUserPrompt,
  SYSTEM_INSTRUCTION,
} from "@/lib/ai/prompts";

import {
  AUTO_FALLBACK_ORDER,
  AVAILABLE_AI_MODELS,
  DEFAULT_AI_MODEL,
  DEFAULT_SYNCED_MODELS,
  type SyncedAiModel,
  buildFallbackChain,
  executeWithModelFallback,
  filterAndSortGoogleModels,
} from "@/lib/ai/models";

export {
  AUTO_FALLBACK_ORDER,
  AVAILABLE_AI_MODELS,
  DEFAULT_AI_MODEL,
  buildFallbackChain,
};

export interface AIResult {
  html: string;
  modelUsed: string;
  promptTokens?: number;
  outputTokens?: number;
  summary: string;
}

export interface GenerateInput {
  title: string;
  subject?: string | null;
  gradeLevel?: string | null;
  interactiveType?: string | null;
  extractedText: string;
  teacherPrompt: string;
  model?: string;
  fallbackModels?: string[];
}

export interface ReviseInput {
  title: string;
  extractedText: string;
  currentHtml: string;
  instruction: string;
  recentMessages?: Array<{ role: "USER" | "ASSISTANT"; content: string }>;
  model?: string;
  fallbackModels?: string[];
}

export interface AIProvider {
  generateInteractive(input: GenerateInput): Promise<AIResult>;
  reviseInteractive(input: ReviseInput): Promise<AIResult>;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildDemoInteractiveHtml(input: {
  title: string;
  subject?: string | null;
  gradeLevel?: string | null;
  extractedText: string;
  note: string;
  revisionBadge?: string;
  accentColor?: string;
}): string {
  const accent = input.accentColor || "#0F766E";
  const excerpt = (input.extractedText || "Materi pembelajaran interaktif berbasis prompt guru.")
    .slice(0, 320)
    .trim();
  const safeTitle = escapeHtml(input.title);
  const safeSubject = escapeHtml(input.subject || "Umum");
  const safeGrade = escapeHtml(input.gradeLevel || "Semua Jenjang");
  const safeExcerpt = escapeHtml(excerpt);
  const safeNote = escapeHtml(input.note);
  const badgeHtml = input.revisionBadge
    ? `<span style="display:inline-block;background:#FEF3C7;color:#92400E;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;margin-bottom:8px;">${escapeHtml(input.revisionBadge)}</span>`
    : "";

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #FAF9F5; color: #1C1917; line-height: 1.5; }
    .wrap { max-width: 720px; margin: 0 auto; padding: 20px 16px 48px; }
    .card { background: #fff; border: 1px solid #E7E5E0; border-radius: 16px; padding: 20px; margin-bottom: 16px; box-shadow: 0 2px 10px rgba(0,0,0,0.03); }
    .tag { display: inline-block; font-size: 12px; font-weight: 600; color: ${accent}; background: #F0FDFA; padding: 4px 10px; border-radius: 999px; margin-right: 6px; }
    h1 { font-size: 24px; margin: 10px 0 6px; }
    .btn { background: ${accent}; color: #fff; border: 0; border-radius: 12px; padding: 12px 18px; font-weight: 700; font-size: 15px; cursor: pointer; min-height: 44px; }
    .btn-outline { background: #fff; color: #1C1917; border: 1px solid #D6D3D1; border-radius: 12px; padding: 12px 16px; font-weight: 600; font-size: 15px; cursor: pointer; width: 100%; text-align: left; margin-top: 8px; min-height: 46px; }
    .btn-outline.correct { background: #ECFDF5; border-color: #059669; color: #065F46; }
    .btn-outline.wrong { background: #FEF2F2; border-color: #DC2626; color: #991B1B; }
    .progress { height: 8px; background: #E7E5E0; border-radius: 999px; overflow: hidden; margin: 12px 0; }
    .bar { height: 100%; background: ${accent}; width: 0%; transition: width 0.3s; }
    .result { text-align: center; padding: 12px 0; }
    .score { font-size: 40px; font-weight: 800; color: ${accent}; margin: 8px 0; }
    .muted { color: #57534E; font-size: 14px; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      ${badgeHtml}
      <div>
        <span class="tag">${safeSubject}</span>
        <span class="tag">${safeGrade}</span>
      </div>
      <h1>${safeTitle}</h1>
      <p class="muted">${safeExcerpt}</p>
      <div class="progress"><div id="bar" class="bar"></div></div>
      <div id="step-label" class="muted">Langkah 1 dari 2 · Mode Pratinjau Interaktif</div>
    </div>

    <div id="stage-learn" class="card">
      <h2 style="margin-top:0;font-size:18px;">Eksplorasi Konsep</h2>
      <p class="muted">Catatan prompt aktif: <strong>${safeNote}</strong></p>
      <p>Geser slider tingkat pemahamanmu sebelum masuk ke kuis evaluasi:</p>
      <input id="slider" type="range" min="1" max="5" value="3" style="width:100%;accent-color:${accent};" />
      <p id="slider-text" class="muted" style="font-weight:600;">Tingkat kesiapan: 3 / 5</p>
      <button type="button" class="btn" id="btn-start-quiz">Lanjut ke Kuis Evaluasi</button>
    </div>

    <div id="stage-quiz" class="card" style="display:none;">
      <h2 id="q-title" style="margin-top:0;font-size:18px;">Pertanyaan 1</h2>
      <p id="q-text"></p>
      <div id="options"></div>
      <p id="feedback" class="muted" style="margin-top:12px;"></p>
      <button type="button" class="btn" id="btn-next" style="display:none;margin-top:10px;">Lanjut</button>
    </div>

    <div id="stage-done" class="card result" style="display:none;">
      <h2 style="margin-top:0;">Evaluasi Selesai!</h2>
      <div id="final-score" class="score">0 / 100</div>
      <p id="final-summary" class="muted"></p>
      <button type="button" class="btn" id="btn-retry">Ulangi Kuis</button>
    </div>
  </div>

  <script>
    var questions = [
      { q: "Langkah pertama yang paling tepat saat mempelajari materi ini adalah...", opts: ["Memahami tujuan dan konsep inti", "Menghafal tanpa membaca contoh", "Melewati evaluasi"], ans: 0, exp: "Memahami konsep inti membantu menjawab soal penalaran." },
      { q: "Apa manfaat utama menguji diri melalui simulasi atau kuis interaktif?", opts: ["Mendapat umpan balik langsung", "Mengurangi waktu belajar", "Menghindari latihan"], ans: 0, exp: "Umpan balik langsung memperbaiki miskonsepsi lebih cepat." }
    ];
    var idx = 0, correctCount = 0, answered = false;

    var slider = document.getElementById("slider");
    var sliderText = document.getElementById("slider-text");
    slider.addEventListener("input", function() {
      sliderText.textContent = "Tingkat kesiapan: " + slider.value + " / 5";
    });

    function setProgress(pct, label) {
      document.getElementById("bar").style.width = pct + "%";
      document.getElementById("step-label").textContent = label;
      window.EduBridge?.reportProgress({ progress: pct, currentStep: label });
    }

    function renderQuestion() {
      answered = false;
      var item = questions[idx];
      document.getElementById("q-title").textContent = "Pertanyaan " + (idx + 1) + " dari " + questions.length;
      document.getElementById("q-text").textContent = item.q;
      document.getElementById("feedback").textContent = "";
      document.getElementById("btn-next").style.display = "none";
      var box = document.getElementById("options");
      box.innerHTML = "";
      item.opts.forEach(function(opt, i) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "btn-outline";
        b.textContent = opt;
        b.onclick = function() {
          if (answered) return;
          answered = true;
          var isRight = i === item.ans;
          if (isRight) {
            correctCount++;
            b.className = "btn-outline correct";
            document.getElementById("feedback").textContent = "Benar! " + item.exp;
          } else {
            b.className = "btn-outline wrong";
            document.getElementById("feedback").textContent = "Belum tepat. " + item.exp;
          }
          document.getElementById("btn-next").style.display = "inline-block";
          setProgress(Math.round(50 + ((idx + 1) / questions.length) * 40), "Mengerjakan soal " + (idx + 1));
        };
        box.appendChild(b);
      });
    }

    document.getElementById("btn-start-quiz").onclick = function() {
      document.getElementById("stage-learn").style.display = "none";
      document.getElementById("stage-quiz").style.display = "block";
      setProgress(50, "Kuis Evaluasi");
      renderQuestion();
    };

    document.getElementById("btn-next").onclick = function() {
      idx++;
      if (idx < questions.length) {
        renderQuestion();
      } else {
        document.getElementById("stage-quiz").style.display = "none";
        document.getElementById("stage-done").style.display = "block";
        var score = Math.round((correctCount / questions.length) * 100);
        document.getElementById("final-score").textContent = score + " / 100";
        var summary = "Menjawab benar " + correctCount + " dari " + questions.length + " soal.";
        document.getElementById("final-summary").textContent = summary;
        setProgress(100, "Selesai");
        window.EduBridge?.submitResult({
          score: score,
          maxScore: 100,
          completed: true,
          progress: 100,
          summary: summary,
          details: { correctCount: correctCount, total: questions.length }
        });
      }
    };

    document.getElementById("btn-retry").onclick = function() {
      idx = 0; correctCount = 0;
      document.getElementById("stage-done").style.display = "none";
      document.getElementById("stage-quiz").style.display = "block";
      setProgress(50, "Mengulang Kuis");
      renderQuestion();
    };

    setProgress(20, "Membuka Materi");
  </script>
</body>
</html>`;
}

export class GeminiAIProvider implements AIProvider {
  private getClient(): GoogleGenAI | null {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) return null;
    return new GoogleGenAI({ apiKey });
  }

  async generateInteractive(input: GenerateInput): Promise<AIResult> {
    const requestedModel =
      input.model || process.env.GEMINI_DEFAULT_MODEL || DEFAULT_AI_MODEL;
    const client = this.getClient();

    if (!client) {
      if (process.env.ALLOW_DEMO_AI === "true") {
        return {
          html: buildDemoInteractiveHtml({
            title: input.title,
            subject: input.subject,
            gradeLevel: input.gradeLevel,
            extractedText: input.extractedText,
            note: input.teacherPrompt.slice(0, 140),
          }),
          modelUsed: "demo-mode",
          promptTokens: 0,
          outputTokens: 0,
          summary: "Web interaktif berhasil dibuat menggunakan mode demo (ALLOW_DEMO_AI=true).",
        };
      }
      throw new Error(
        "GEMINI_API_KEY belum dikonfigurasi di server. Silakan tambahkan environment variable GEMINI_API_KEY di Coolify."
      );
    }

    const userPrompt = buildGenerateUserPrompt(input);
    const chain =
      input.fallbackModels && input.fallbackModels.length > 0
        ? input.fallbackModels
        : buildFallbackChain(requestedModel);

    const outcome = await executeWithModelFallback(
      chain,
      async (model) => {
        const response = await client.models.generateContent({
          model,
          contents: userPrompt,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            temperature: 0.7,
            maxOutputTokens: 16384,
          },
        });

        const rawText = response.text || "";
        const html = extractHtmlDocument(rawText);
        if (!html || (!html.includes("<html") && !html.includes("<body") && !html.includes("<div"))) {
          throw new Error(`EMPTY_HTML: Model ${model} tidak menghasilkan kode HTML yang valid.`);
        }

        return {
          html,
          promptTokens: response.usageMetadata?.promptTokenCount,
          outputTokens: response.usageMetadata?.candidatesTokenCount,
        };
      },
      { trackCooldown: true }
    );

    const fallbackNote = outcome.fallbackUsed
      ? ` (otomatis beralih ke ${outcome.modelUsed})`
      : "";

    return {
      html: outcome.value.html,
      modelUsed: outcome.modelUsed,
      promptTokens: outcome.value.promptTokens,
      outputTokens: outcome.value.outputTokens,
      summary: `Web pembelajaran interaktif berhasil dibuat sesuai materi dan prompt Anda.${fallbackNote}`,
    };
  }

  async reviseInteractive(input: ReviseInput): Promise<AIResult> {
    const requestedModel =
      input.model || process.env.GEMINI_DEFAULT_MODEL || DEFAULT_AI_MODEL;
    const client = this.getClient();

    if (!client) {
      if (process.env.ALLOW_DEMO_AI === "true") {
        return {
          html: buildDemoInteractiveHtml({
            title: input.title,
            extractedText: input.extractedText,
            note: input.instruction.slice(0, 140),
            revisionBadge: `Revisi diterapkan: ${input.instruction.slice(0, 40)}`,
            accentColor: "#B45309",
          }),
          modelUsed: "demo-mode",
          promptTokens: 0,
          outputTokens: 0,
          summary: `Revisi berhasil diterapkan (mode demo): "${input.instruction.slice(0, 100)}"`,
        };
      }
      throw new Error(
        "GEMINI_API_KEY belum dikonfigurasi di server. Silakan tambahkan environment variable GEMINI_API_KEY di Coolify."
      );
    }

    const userPrompt = buildReviseUserPrompt(input);
    const chain =
      input.fallbackModels && input.fallbackModels.length > 0
        ? input.fallbackModels
        : buildFallbackChain(requestedModel);

    const outcome = await executeWithModelFallback(
      chain,
      async (model) => {
        const response = await client.models.generateContent({
          model,
          contents: userPrompt,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            temperature: 0.5,
            maxOutputTokens: 16384,
          },
        });

        const rawText = response.text || "";
        const html = extractHtmlDocument(rawText);
        if (!html || (!html.includes("<html") && !html.includes("<body") && !html.includes("<div"))) {
          throw new Error(`EMPTY_HTML: Model ${model} tidak mengembalikan HTML hasil revisi yang valid.`);
        }

        return {
          html,
          promptTokens: response.usageMetadata?.promptTokenCount,
          outputTokens: response.usageMetadata?.candidatesTokenCount,
        };
      },
      { trackCooldown: true }
    );

    const fallbackNote = outcome.fallbackUsed
      ? ` (otomatis beralih ke ${outcome.modelUsed})`
      : "";

    return {
      html: outcome.value.html,
      modelUsed: outcome.modelUsed,
      promptTokens: outcome.value.promptTokens,
      outputTokens: outcome.value.outputTokens,
      summary: `Revisi diterapkan: "${input.instruction.slice(0, 120)}"${fallbackNote}`,
    };
  }
}

export async function syncAvailableModelsFromGoogle(): Promise<{
  models: SyncedAiModel[];
  source: "google-api" | "demo-fallback";
}> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    if (process.env.ALLOW_DEMO_AI === "true") {
      return { models: DEFAULT_SYNCED_MODELS, source: "demo-fallback" };
    }
    throw new Error(
      "GEMINI_API_KEY belum dikonfigurasi di server. Tambahkan GEMINI_API_KEY di Coolify terlebih dahulu untuk menarik daftar model langsung dari Google."
    );
  }

  const client = new GoogleGenAI({ apiKey });
  const pager = await client.models.list({ config: { pageSize: 100 } });
  const rawModels: Array<{
    name?: string;
    displayName?: string;
    description?: string;
    inputTokenLimit?: number;
    outputTokenLimit?: number;
    supportedActions?: string[];
  }> = [];

  for await (const model of pager) {
    rawModels.push({
      name: model.name,
      displayName: model.displayName,
      description: model.description,
      inputTokenLimit: model.inputTokenLimit,
      outputTokenLimit: model.outputTokenLimit,
      supportedActions: model.supportedActions,
    });
    if (rawModels.length >= 250) break;
  }

  const filtered = filterAndSortGoogleModels(rawModels);
  if (filtered.length === 0) {
    throw new Error(
      "Tidak ada model text-generation Gemini yang ditemukan pada API key ini."
    );
  }

  return { models: filtered, source: "google-api" };
}

export const aiProvider: AIProvider = new GeminiAIProvider();
