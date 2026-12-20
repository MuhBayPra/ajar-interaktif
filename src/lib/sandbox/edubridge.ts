export const EDUBRIDGE_CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline' 'unsafe-eval' https://cdn.tailwindcss.com https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://unpkg.com",
  "style-src 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://unpkg.com",
  "font-src 'self' data: https://fonts.gstatic.com https://cdn.jsdelivr.net https://cdnjs.cloudflare.com",
  "img-src data: blob: https:",
  "media-src data: blob:",
  "connect-src 'none'",
  "frame-ancestors 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

export function buildEduBridgeScript(): string {
  return `<script>
(function() {
  if (window.EduBridge) return;
  function safePost(action, payload) {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({
          source: "ajar-edubridge",
          action: action,
          payload: payload
        }, "*");
      }
    } catch (e) {}
  }
  window.EduBridge = {
    reportProgress: function(data) {
      var progress = typeof data === "number" ? data : (data && typeof data.progress === "number" ? data.progress : 0);
      progress = Math.max(0, Math.min(100, Math.round(progress)));
      var currentStep = data && typeof data.currentStep === "string" ? data.currentStep.slice(0, 200) : undefined;
      safePost("progress", { progress: progress, currentStep: currentStep });
    },
    submitResult: function(data) {
      var d = data || {};
      var score = typeof d.score === "number" && isFinite(d.score) ? d.score : null;
      var maxScore = typeof d.maxScore === "number" && isFinite(d.maxScore) ? d.maxScore : null;
      var progress = typeof d.progress === "number" && isFinite(d.progress)
        ? Math.max(0, Math.min(100, Math.round(d.progress)))
        : 100;
      var summary = typeof d.summary === "string" ? d.summary.slice(0, 1000) : undefined;
      var details = null;
      try {
        details = d.details !== undefined ? JSON.parse(JSON.stringify(d.details)) : null;
      } catch (e) {
        details = null;
      }
      safePost("result", {
        score: score,
        maxScore: maxScore,
        completed: d.completed !== false,
        progress: progress,
        summary: summary,
        details: details
      });
    }
  };
})();
</script>`;
}

export function extractHtmlDocument(rawOutput: string): string {
  const trimmed = rawOutput.trim();

  // Extract from fenced code block if wrapped in ```html ... ``` or ``` ... ```
  const fenceMatch = trimmed.match(/```(?:html|htm)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  const doctypeIdx = candidate.search(/<!doctype\s+html/i);
  const htmlStartIdx = doctypeIdx >= 0 ? doctypeIdx : candidate.search(/<html[\s>]/i);

  if (htmlStartIdx >= 0) {
    const sliced = candidate.slice(htmlStartIdx);
    const htmlEndMatch = sliced.match(/<\/html\s*>/i);
    if (htmlEndMatch && htmlEndMatch.index !== undefined) {
      return sliced.slice(0, htmlEndMatch.index + htmlEndMatch[0].length).trim();
    }
    return sliced.trim();
  }

  return candidate;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function wrapInteractiveHtml(
  rawHtml: string,
  options?: { title?: string }
): string {
  const title = escapeHtmlAttr(options?.title || "Media Pembelajaran Interaktif");
  const cleanHtml = extractHtmlDocument(rawHtml);
  const cspMeta = `<meta http-equiv="Content-Security-Policy" content="${EDUBRIDGE_CSP}">`;
  const bridgeScript = buildEduBridgeScript();
  const injection = `\n${cspMeta}\n${bridgeScript}\n`;

  // Inject right after opening <head ...> if present
  const headOpenMatch = cleanHtml.match(/<head(?:\s[^>]*)?>/i);
  if (headOpenMatch && headOpenMatch.index !== undefined) {
    const insertAt = headOpenMatch.index + headOpenMatch[0].length;
    return `${cleanHtml.slice(0, insertAt)}${injection}${cleanHtml.slice(insertAt)}`;
  }

  // If <html> exists without <head>, insert a <head> right after <html ...>
  const htmlOpenMatch = cleanHtml.match(/<html(?:\s[^>]*)?>/i);
  if (htmlOpenMatch && htmlOpenMatch.index !== undefined) {
    const insertAt = htmlOpenMatch.index + htmlOpenMatch[0].length;
    return `${cleanHtml.slice(0, insertAt)}\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1.0">\n<title>${title}</title>${injection}</head>\n${cleanHtml.slice(insertAt)}`;
  }

  // Otherwise wrap fragment in a complete HTML5 document
  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title}</title>${injection}</head>
<body>
${cleanHtml}
</body>
</html>`;
}
