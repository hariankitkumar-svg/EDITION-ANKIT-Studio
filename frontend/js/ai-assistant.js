/**
 * EDITION ANKIT — Dedicated Free AI Assistant Module
 * Styled strictly in Deep Soft 3D Neumorphism (UI-2).
 * Features:
 *  - Persistent SQLite chat history (create, search, rename, delete, restore)
 *  - Real SSE streaming chat (Pollinations Zero-Key Free AI + optional Groq/Gemini/OpenRouter)
 *  - Auto chat title generation
 *  - Real file & image upload + parsing (PDF, DOCX, PPTX, XLSX, CSV, TXT, code, JPG/PNG/WEBP)
 *  - Drag-and-drop attachments with preview chips & remove button
 *  - Real AI image generation inline (1:1, 16:9, 9:16, 4:5) with download & refine
 *  - Real Web Speech API Microphone (en-IN / hi-IN) + TTS Voice Playback (Play/Pause/Stop)
 *  - Rich Markdown renderer (tables, lists, syntax-highlighted code blocks + Copy Code)
 *  - Edit user message, Regenerate, Copy, Stop Generating, Retry, Settings modal
 */
(function () {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  let hostEl = null;
  let conversations = [];
  let activeConvId = "";
  let activeConv = null;
  let pendingAtts = []; // [{id, original_name, kind, url, has_text}]
  let imageMode = false;
  let imgAspect = "1:1";
  let imgStyle = "natural";
  let isStreaming = false;
  let abortCtrl = null;
  let sidebarOpen = true;
  let searchQuery = "";
  let recognition = null;
  let listening = false;
  let speechLang = localStorage.getItem("ea_ai_lang") || "en-IN";
  let providerPref = localStorage.getItem("ea_ai_provider") || "auto";
  let apiKeyOverride = sessionStorage.getItem("ea_ai_key_override") || "";
  let showSettings = false;
  let speakingMsgId = "";
  let lastFailedPayload = null;
  let providersMeta = [];

  // ── Safe Lightweight Markdown + Syntax Highlighter ──────────────────────
  function highlightCode(code, lang) {
    let s = esc(code);
    s = s.replace(/(\/\/[^\n]*|#[^\n]*)/g, '<span style="color:#6A737D;">$1</span>');
    s = s.replace(/(&quot;[^&]*?&quot;|&#39;[^&]*?&#39;)/g, '<span style="color:#0A7B56;">$1</span>');
    s = s.replace(/\b(function|const|let|var|return|if|else|for|while|class|def|import|from|async|await|try|except|catch|new|true|false|null|None|True|False|public|private|static|void|int|String)\b/g, '<span style="color:#D95050;font-weight:700;">$1</span>');
    return s;
  }

  function renderMarkdown(raw) {
    const src = String(raw || "");
    const blocks = [];
    let txt = src.replace(/```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
      const idx = blocks.length;
      blocks.push(
        `<div class="eaa-code-wrap"><div class="eaa-code-head"><span class="mono">${esc(lang || "code")}</span><button type="button" class="eaa-mini-btn" data-copy-code="${idx}">Copy Code</button></div><pre><code data-raw-code="${idx}">${highlightCode(code.trimEnd(), lang)}</code></pre></div>`
      );
      return `@@CODEBLOCK_${idx}@@`;
    });

    // Escape remaining HTML safely
    txt = esc(txt);

    // Inline code
    txt = txt.replace(/`([^`\n]+)`/g, '<code class="eaa-inline-code">$1</code>');
    // Bold & italic
    txt = txt.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
    txt = txt.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
    // Headings
    txt = txt.replace(/^### (.+)$/gm, "<h4>$1</h4>");
    txt = txt.replace(/^## (.+)$/gm, "<h3>$1</h3>");
    txt = txt.replace(/^# (.+)$/gm, "<h2>$1</h2>");
    // Simple markdown tables
    txt = txt.replace(/((?:^\|.*\|$\n?)+)/gm, (tbl) => {
      const lines = tbl.trim().split("\n").map((l) => l.trim()).filter(Boolean);
      if (lines.length < 2) return tbl;
      const rows = lines.filter((l) => !/^\|[\s:|-]+\|$/.test(l)).map((l) =>
        l.replace(/^\||\|$/g, "").split("|").map((c) => c.trim())
      );
      if (!rows.length) return tbl;
      let h = `<div class="eaa-tbl-wrap"><table class="eaa-tbl"><thead><tr>${rows[0].map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>`;
      rows.slice(1).forEach((r) => { h += `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`; });
      return h + "</tbody></table></div>";
    });
    // Lists
    txt = txt.replace(/^(?:[-*] )(.+)$/gm, "<li>$1</li>");
    txt = txt.replace(/(<li>.*<\/li>\n?)+/g, (m) => `<ul>${m}</ul>`);
    // Line breaks
    txt = txt.replace(/\n{2,}/g, "<br><br>").replace(/\n/g, "<br>");

    // Restore code blocks
    blocks.forEach((b, i) => {
      txt = txt.replace(`@@CODEBLOCK_${i}@@`, b);
    });
    return txt;
  }

  // ── API Helpers ─────────────────────────────────────────────────────────
  async function loadProviders() {
    try {
      const r = await fetch("/api/v1/ai/providers");
      if (r.ok) {
        const d = await r.json();
        providersMeta = d.providers || [];
      }
    } catch (_) {}
  }

  async function loadConversations(q = "") {
    try {
      const r = await fetch(`/api/v1/ai/conversations?q=${encodeURIComponent(q)}`);
      if (!r.ok) return;
      const d = await r.json();
      conversations = d.items || [];
    } catch (_) {}
  }

  async function openConversation(id) {
    if (!id) {
      activeConvId = "";
      activeConv = null;
      pendingAtts = [];
      render();
      return;
    }
    try {
      const r = await fetch(`/api/v1/ai/conversations/${encodeURIComponent(id)}`);
      if (!r.ok) return;
      activeConv = await r.json();
      activeConvId = activeConv.id;
      pendingAtts = [];
      if (window.innerWidth <= 900) sidebarOpen = false;
      render();
      scrollToBottom();
    } catch (_) {}
  }

  async function createNewChat() {
    stopStreaming();
    activeConvId = "";
    activeConv = null;
    pendingAtts = [];
    lastFailedPayload = null;
    if (window.innerWidth <= 900) sidebarOpen = false;
    render();
    hostEl?.querySelector("#eaa-input")?.focus();
  }

  async function renameConv(id) {
    const cur = conversations.find((c) => c.id === id);
    const next = prompt("Rename conversation:", cur?.title || "New Conversation");
    if (!next || !next.trim()) return;
    await fetch(`/api/v1/ai/conversations/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: next.trim() }),
    });
    await loadConversations(searchQuery);
    if (activeConv && activeConv.id === id) activeConv.title = next.trim();
    render();
  }

  async function deleteConv(id) {
    if (!confirm("Delete this conversation and its uploaded files?")) return;
    await fetch(`/api/v1/ai/conversations/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (activeConvId === id) {
      activeConvId = "";
      activeConv = null;
    }
    await loadConversations(searchQuery);
    render();
  }

  function stopStreaming() {
    if (abortCtrl) {
      abortCtrl.abort();
      abortCtrl = null;
    }
    isStreaming = false;
  }

  function scrollToBottom() {
    const sc = hostEl?.querySelector("#eaa-messages");
    if (sc) sc.scrollTop = sc.scrollHeight;
  }

  // ── Voice Input (SpeechRecognition) & TTS ───────────────────────────────
  function toggleMic() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      alert("Speech Recognition is not supported in this browser. Try Chrome or Edge.");
      return;
    }
    if (listening && recognition) {
      recognition.stop();
      listening = false;
      renderComposerState();
      return;
    }
    recognition = new SR();
    recognition.lang = speechLang;
    recognition.interimResults = true;
    recognition.continuous = false;
    const input = hostEl?.querySelector("#eaa-input");
    const baseVal = input ? input.value : "";

    recognition.onstart = () => { listening = true; renderComposerState(); };
    recognition.onerror = (e) => {
      listening = false;
      renderComposerState();
      if (e.error === "not-allowed") alert("Microphone permission denied. Please allow microphone access.");
    };
    recognition.onend = () => { listening = false; renderComposerState(); };
    recognition.onresult = (ev) => {
      let trans = "";
      for (let i = 0; i < ev.results.length; i++) trans += ev.results[i][0].transcript;
      if (input) input.value = (baseVal ? baseVal + " " : "") + trans.trim();
    };
    recognition.start();
  }

  function speakText(msgId, text) {
    if (!("speechSynthesis" in window)) {
      alert("Text-to-Speech is not supported in this browser.");
      return;
    }
    if (speakingMsgId === msgId) {
      if (speechSynthesis.speaking && !speechSynthesis.paused) speechSynthesis.pause();
      else if (speechSynthesis.paused) speechSynthesis.resume();
      else { speechSynthesis.cancel(); speakingMsgId = ""; }
      renderMessages();
      return;
    }
    speechSynthesis.cancel();
    const clean = String(text || "").replace(/```[\s\S]*?```/g, " code block omitted ").replace(/[#*`_]/g, "");
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = speechLang;
    u.onend = () => { speakingMsgId = ""; renderMessages(); };
    u.onerror = () => { speakingMsgId = ""; renderMessages(); };
    speakingMsgId = msgId;
    speechSynthesis.speak(u);
    renderMessages();
  }

  function stopSpeaking() {
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    speakingMsgId = "";
    renderMessages();
  }

  // ── Upload Attachments ──────────────────────────────────────────────────
  async function uploadFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const status = hostEl?.querySelector("#eaa-status");
    if (status) status.textContent = `Uploading & parsing ${files.length} file(s)...`;
    const fd = new FormData();
    fd.append("conversation_id", activeConvId || "");
    files.forEach((f) => fd.append("files", f));
    try {
      const r = await fetch("/api/v1/ai/upload", { method: "POST", body: fd });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || "Upload failed");
      if (!activeConvId && d.conversation_id) {
        activeConvId = d.conversation_id;
        await loadConversations(searchQuery);
        activeConv = await (await fetch(`/api/v1/ai/conversations/${activeConvId}`)).json();
      }
      pendingAtts = [...pendingAtts, ...(d.items || [])];
      if (status) status.textContent = d.errors?.length ? `Uploaded with note: ${d.errors.join("; ")}` : `✓ Ready: ${(d.items || []).map((x) => x.original_name).join(", ")}`;
      render();
    } catch (err) {
      if (status) status.textContent = `✗ Upload error: ${err.message}`;
    }
  }

  // ── Generate Image ──────────────────────────────────────────────────────
  async function generateImage(promptText) {
    const p = promptText.trim();
    if (!p) return;
    isStreaming = true;
    lastFailedPayload = null;
    const status = hostEl?.querySelector("#eaa-status");
    if (status) status.textContent = `Generating ${imgAspect} image with Free AI...`;
    renderComposerState();

    try {
      const r = await fetch("/api/v1/ai/image/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversation_id: activeConvId || "",
          prompt: p,
          aspect_ratio: imgAspect,
          style: imgStyle,
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail || "Image generation failed");
      activeConvId = d.conversation_id;
      await loadConversations(searchQuery);
      activeConv = await (await fetch(`/api/v1/ai/conversations/${activeConvId}`)).json();
      if (status) status.textContent = "✓ Image generated!";
      imageMode = false;
      render();
      scrollToBottom();
    } catch (err) {
      if (status) status.textContent = `✗ ${err.message}`;
      lastFailedPayload = { kind: "image", prompt: p };
      render();
    } finally {
      isStreaming = false;
      renderComposerState();
    }
  }

  // ── Stream Chat Message ─────────────────────────────────────────────────
  async function sendChatMessage(opts = {}) {
    const input = hostEl?.querySelector("#eaa-input");
    const msgText = (opts.message !== undefined ? opts.message : (input?.value || "")).trim();
    const attIds = opts.attachment_ids || pendingAtts.map((a) => a.id);

    if (imageMode && !opts.regenerate_from_id && !opts.edit_message_id) {
      if (input) input.value = "";
      await generateImage(msgText);
      return;
    }
    if (!msgText && !attIds.length && !opts.regenerate_from_id) return;

    if (input && opts.message === undefined) input.value = "";
    const status = hostEl?.querySelector("#eaa-status");
    if (status) status.textContent = "Thinking...";
    isStreaming = true;
    lastFailedPayload = null;
    abortCtrl = new AbortController();

    if (!activeConv) {
      activeConv = { id: activeConvId || "", title: "New Conversation", messages: [] };
    }
    if (!opts.regenerate_from_id && !opts.edit_message_id) {
      activeConv.messages.push({
        id: "tmp_user_" + Date.now(),
        role: "user",
        content: msgText,
        attachments: [...pendingAtts],
      });
    } else if (opts.edit_message_id) {
      const idx = activeConv.messages.findIndex((m) => m.id === opts.edit_message_id);
      if (idx >= 0) activeConv.messages = activeConv.messages.slice(0, idx);
      activeConv.messages.push({ id: "tmp_user_" + Date.now(), role: "user", content: msgText, attachments: [] });
    } else if (opts.regenerate_from_id) {
      const idx = activeConv.messages.findIndex((m) => m.id === opts.regenerate_from_id);
      if (idx >= 0) activeConv.messages = activeConv.messages.slice(0, idx);
    }

    const tmpAiId = "tmp_ai_" + Date.now();
    const tmpAi = { id: tmpAiId, role: "assistant", content: "", model_used: "streaming..." };
    activeConv.messages.push(tmpAi);
    const usedPending = [...pendingAtts];
    pendingAtts = [];
    renderMessages();
    renderComposerState();
    scrollToBottom();

    try {
      const resp = await fetch("/api/v1/ai/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: abortCtrl.signal,
        body: JSON.stringify({
          conversation_id: activeConvId || "",
          message: msgText,
          attachment_ids: attIds,
          provider: providerPref,
          api_key_override: apiKeyOverride,
          edit_message_id: opts.edit_message_id || "",
          regenerate_from_id: opts.regenerate_from_id || "",
        }),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({ detail: `HTTP ${resp.status}` }));
        throw new Error(err.detail || "AI request failed");
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const events = buf.split("\n\n");
        buf = events.pop() || "";
        for (const evBlock of events) {
          const lines = evBlock.split("\n");
          let evName = "message";
          let dataRaw = "";
          for (const ln of lines) {
            if (ln.startsWith("event:")) evName = ln.slice(6).trim();
            if (ln.startsWith("data:")) dataRaw += ln.slice(5).trim();
          }
          if (!dataRaw) continue;
          const payload = JSON.parse(dataRaw);
          if (evName === "meta") {
            activeConvId = payload.conversation_id;
            activeConv.id = activeConvId;
            activeConv.title = payload.title || activeConv.title;
            tmpAi.model_used = `${payload.provider}/${payload.model}`;
            if (status) status.textContent = `Streaming from ${payload.provider} (${payload.model})...`;
            if (payload.user_message) {
              const uIdx = activeConv.messages.findIndex((m) => String(m.id).startsWith("tmp_user_"));
              if (uIdx >= 0) activeConv.messages[uIdx] = payload.user_message;
            }
          } else if (evName === "delta") {
            tmpAi.content += payload.text || "";
            const bubble = hostEl?.querySelector(`[data-msg-content="${tmpAiId}"]`);
            if (bubble) {
              bubble.innerHTML = renderMarkdown(tmpAi.content);
              scrollToBottom();
            }
          } else if (evName === "error") {
            throw new Error(payload.message || "AI stream error");
          } else if (evName === "done") {
            const idx = activeConv.messages.findIndex((m) => m.id === tmpAiId);
            if (idx >= 0 && payload.assistant_message) activeConv.messages[idx] = payload.assistant_message;
            activeConv.title = payload.title || activeConv.title;
            if (status) status.textContent = "";
          }
        }
      }
      await loadConversations(searchQuery);
      render();
      scrollToBottom();
    } catch (err) {
      if (err.name === "AbortError") {
        if (status) status.textContent = "Generation stopped.";
      } else {
        if (status) status.textContent = `✗ ${err.message}`;
        pendingAtts = usedPending;
        lastFailedPayload = { kind: "chat", message: msgText, attachment_ids: attIds };
        if (activeConv) activeConv.messages = activeConv.messages.filter((m) => m.id !== tmpAiId || m.content.trim());
      }
      render();
    } finally {
      isStreaming = false;
      abortCtrl = null;
      renderComposerState();
    }
  }

  function renderComposerState() {
    const mic = hostEl?.querySelector("#eaa-mic-btn");
    if (mic) mic.classList.toggle("active", listening);
    const sendBtn = hostEl?.querySelector("#eaa-send-btn");
    if (sendBtn) {
      sendBtn.textContent = isStreaming ? "■ Stop" : (imageMode ? "✦ Generate" : "↑ Send");
      sendBtn.classList.toggle("is-stop", isStreaming);
    }
  }

  function renderMessages() {
    const box = hostEl?.querySelector("#eaa-messages");
    if (!box) return;
    const msgs = activeConv?.messages || [];
    if (!msgs.length) {
      box.innerHTML = `
        <div class="eaa-empty">
          <h3>EDITION ANKIT · Free AI Assistant</h3>
          <p>Ask anything in <strong>English or Hinglish</strong> — coding, math, research, video editing, personal advice, upload PDFs/DOCX/XLSX/images, use your voice, or generate images right here.</p>
          <div class="eaa-starters">
            <button type="button" class="eaa-starter" data-starter="Explain Java loops with a simple Hinglish example">Java Loops (Hinglish)</button>
            <button type="button" class="eaa-starter" data-starter="I am feeling stuck about my career and studies. Give me honest, practical perspective.">Career &amp; Personal Advice</button>
            <button type="button" class="eaa-starter" data-starter="Write a viral 30-second Instagram Reel script about cinematic travel editing">Viral Reel Script</button>
            <button type="button" class="eaa-starter" data-starter-img="Cinematic neon cyberpunk Tokyo street in rain, 35mm film photography">✦ Generate AI Image</button>
            <button type="button" class="eaa-starter" id="eaa-starter-video-seo">🎬 Analyze Video (IG / YT / FB SEO)</button>
          </div>
        </div>`;
      box.querySelectorAll("[data-starter]").forEach((b) => b.addEventListener("click", () => sendChatMessage({ message: b.dataset.starter })));
      box.querySelectorAll("[data-starter-img]").forEach((b) => b.addEventListener("click", () => { imageMode = true; render(); generateImage(b.dataset.starterImg); }));
      box.querySelector("#eaa-starter-video-seo")?.addEventListener("click", () => {
        const inp = hostEl?.querySelector("#eaa-input");
        if (inp) inp.value = "Do a deep analysis of this video and generate exact captions, titles, descriptions, keywords, and trending hashtags for Instagram, YouTube, and Facebook.";
        hostEl?.querySelector("#eaa-doc-up")?.click();
      });
      return;
    }

    box.innerHTML = msgs.map((m) => {
      const isUser = m.role === "user";
      const attsHTML = (m.attachments || []).map((a) =>
        a.kind === "image"
          ? `<img src="${esc(a.url)}" alt="${esc(a.original_name)}" class="eaa-att-img" />`
          : `<span class="eaa-att-chip mono">${a.kind === "video" ? "🎬" : "📄"} ${esc(a.original_name)}</span>`
      ).join("");
      const genImgHTML = m.image_url ? `
        <div class="eaa-gen-img-box">
          <img src="${esc(m.image_url)}" alt="${esc(m.image_prompt || "Generated image")}" />
          <div class="eaa-gen-img-actions">
            <a href="${esc(m.image_url)}" download="${esc((window.EA_CLEAN_DL ? window.EA_CLEAN_DL(m.image_prompt || "AI Generated Image", "", "jpg") : "AI Generated Image.jpg"))}" class="eaa-mini-btn">↓ Download</a>
            <button type="button" class="eaa-mini-btn" data-refine-img="${esc(m.image_prompt || "")}">✎ Request Changes</button>
          </div>
        </div>` : "";
      return `
        <div class="eaa-msg ${isUser ? "user" : "assistant"}">
          <div class="eaa-msg-meta mono">
            <span>${isUser ? "YOU" : `AI · ${esc(m.model_used || "free")}`}</span>
          </div>
          ${attsHTML ? `<div class="eaa-msg-atts">${attsHTML}</div>` : ""}
          <div class="eaa-msg-body" data-msg-content="${esc(m.id)}">${m.content ? (isUser ? esc(m.content).replace(/\n/g, "<br>") : renderMarkdown(m.content)) : (isStreaming ? '<span class="mono" style="opacity:.6;">● Thinking...</span>' : "")}</div>
          ${genImgHTML}
          <div class="eaa-msg-actions">
            ${!isUser ? `
              <button type="button" class="eaa-mini-btn" data-copy-msg="${esc(m.id)}">Copy</button>
              <button type="button" class="eaa-mini-btn" data-speak-msg="${esc(m.id)}">${speakingMsgId === m.id ? "⏸ Pause/Resume" : "🔊 Listen"}</button>
              ${speakingMsgId === m.id ? `<button type="button" class="eaa-mini-btn" data-stop-speak="1">■ Stop Voice</button>` : ""}
              <button type="button" class="eaa-mini-btn" data-regen-msg="${esc(m.id)}">↻ Regenerate</button>
            ` : `
              <button type="button" class="eaa-mini-btn" data-edit-msg="${esc(m.id)}">✎ Edit</button>
            `}
          </div>
        </div>`;
    }).join("") + (lastFailedPayload ? `
      <div class="eaa-retry-bar">
        <span class="mono">Last request failed.</span>
        <button type="button" class="eaa-mini-btn" id="eaa-retry-btn">↻ Retry</button>
      </div>` : "");

    box.querySelectorAll("[data-copy-msg]").forEach((b) => b.addEventListener("click", () => {
      const m = msgs.find((x) => x.id === b.dataset.copyMsg);
      if (m) navigator.clipboard?.writeText(m.content || "");
      b.textContent = "✓ Copied";
      setTimeout(() => { b.textContent = "Copy"; }, 1200);
    }));
    box.querySelectorAll("[data-copy-code]").forEach((b) => b.addEventListener("click", () => {
      const codeEl = box.querySelector(`[data-raw-code="${b.dataset.copyCode}"]`);
      if (codeEl) navigator.clipboard?.writeText(codeEl.textContent || "");
      b.textContent = "✓ Copied";
      setTimeout(() => { b.textContent = "Copy Code"; }, 1200);
    }));
    box.querySelectorAll("[data-speak-msg]").forEach((b) => b.addEventListener("click", () => {
      const m = msgs.find((x) => x.id === b.dataset.speakMsg);
      if (m) speakText(m.id, m.content);
    }));
    box.querySelectorAll("[data-stop-speak]").forEach((b) => b.addEventListener("click", stopSpeaking));
    box.querySelectorAll("[data-regen-msg]").forEach((b) => b.addEventListener("click", () => {
      sendChatMessage({ regenerate_from_id: b.dataset.regenMsg });
    }));
    box.querySelectorAll("[data-edit-msg]").forEach((b) => b.addEventListener("click", () => {
      const m = msgs.find((x) => x.id === b.dataset.editMsg);
      if (!m) return;
      const updated = prompt("Edit your message:", m.content || "");
      if (updated !== null && updated.trim()) sendChatMessage({ message: updated.trim(), edit_message_id: m.id });
    }));
    box.querySelectorAll("[data-refine-img]").forEach((b) => b.addEventListener("click", () => {
      imageMode = true;
      render();
      const inp = hostEl?.querySelector("#eaa-input");
      if (inp) { inp.value = b.dataset.refineImg + ", "; inp.focus(); }
    }));
    box.querySelector("#eaa-retry-btn")?.addEventListener("click", () => {
      if (!lastFailedPayload) return;
      if (lastFailedPayload.kind === "image") generateImage(lastFailedPayload.prompt);
      else sendChatMessage({ message: lastFailedPayload.message, attachment_ids: lastFailedPayload.attachment_ids });
    });
  }

  function render() {
    if (!hostEl) return;
    hostEl.innerHTML = `
      <style>
        .eaa-shell{display:grid;grid-template-columns:${sidebarOpen ? "270px 1fr" : "1fr"};gap:16px;min-height:660px;height:calc(100vh - 200px);max-height:820px;position:relative;}
        @media(max-width:900px){.eaa-shell{grid-template-columns:1fr;height:auto;min-height:580px;}.eaa-sidebar{position:fixed;inset:72px auto 12px 12px;width:270px;z-index:900;display:${sidebarOpen ? "flex" : "none"}!important;}}
        .eaa-sidebar,.eaa-main{border-radius:22px;background:linear-gradient(160deg,#FCFBF9 0%,#E8E7E3 48%,#D2D0CA 100%);box-shadow:inset 0 2px 0 rgba(255,255,255,.98),inset 0 -5px 9px rgba(100,95,84,.2),0 2px 0 #D0CEC7,0 5px 0 #C3C1B9,0 8px 0 #B4B1A8,12px 24px 28px rgba(65,60,51,.35);display:flex;flex-direction:column;overflow:hidden;min-height:0;}
        .eaa-sidebar{padding:14px;gap:10px;}
        .eaa-search,.eaa-input{background:#D8D7D2;border:none;border-radius:14px;padding:10px 12px;color:#222326;font-family:Inter,sans-serif;box-shadow:inset 0 5px 9px rgba(89,84,74,.48),inset 0 1px 2px rgba(75,70,60,.4),0 1.5px 0 #FFF;outline:none;width:100%;}
        .eaa-search:focus,.eaa-input:focus{box-shadow:inset 0 5px 9px rgba(89,84,74,.48),0 0 0 2px #FD7979;}
        .eaa-conv-list{flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:2px;}
        .eaa-conv-row{display:flex;align-items:center;gap:6px;padding:9px 10px;border-radius:14px;background:linear-gradient(160deg,#FCFBF9,#E4E2DD);box-shadow:inset 0 1px 0 #FFF,0 3px 0 #C1BEB6,4px 8px 12px rgba(65,60,51,.2);cursor:pointer;transition:transform .12s;}
        .eaa-conv-row:hover{transform:translateY(-1px);}
        .eaa-conv-row.active{background:#D8D7D2;box-shadow:inset 0 4px 8px rgba(89,84,74,.42),0 1px 0 #FFF;}
        .eaa-conv-title{flex:1;font-size:.78rem;font-weight:700;color:#222326;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
        .eaa-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;border-bottom:1px solid rgba(0,0,0,.08);}
        .eaa-messages{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:14px;min-height:260px;}
        .eaa-empty{text-align:center;margin:auto;max-width:560px;padding:20px;color:#444;}
        .eaa-empty h3{margin:0 0 8px;color:#222326;font-size:1.3rem;}
        .eaa-starters{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:16px;}
        .eaa-starter,.eaa-mini-btn,.eaa-tool-btn{border:none;border-radius:20px;padding:6px 12px;font-size:.72rem;font-weight:700;color:#222326;cursor:pointer;background:linear-gradient(165deg,#FCFBF9,#E3E1DC);box-shadow:inset 0 1px 1px #FFF,0 3px 0 #BFBCB4,3px 6px 10px rgba(65,60,51,.22);}
        .eaa-mini-btn:active,.eaa-tool-btn:active,.eaa-starter:active{transform:translateY(2px);}
        .eaa-tool-btn.active{background:linear-gradient(180deg,#FFC2C2,#FD7979 40%,#D95050);color:#FFF;box-shadow:0 3px 0 #B83B3B;}
        .eaa-msg{max-width:86%;padding:12px 15px;border-radius:18px;font-size:.88rem;line-height:1.55;color:#222326;word-wrap:break-word;}
        .eaa-msg.user{align-self:flex-end;background:linear-gradient(165deg,#FFF2F2,#FFE0E0);box-shadow:inset 0 1px 0 #FFF,0 3px 0 #F2B6B6,4px 8px 14px rgba(253,121,121,.18);}
        .eaa-msg.assistant{align-self:flex-start;background:linear-gradient(165deg,#FCFBF9,#EBEAE6);box-shadow:inset 0 1px 0 #FFF,0 3px 0 #C6C3BC,5px 10px 16px rgba(65,60,51,.2);}
        .eaa-msg-meta{font-size:.64rem;color:#666660;margin-bottom:5px;font-weight:700;}
        .eaa-msg-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;}
        .eaa-msg-atts{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;}
        .eaa-att-img{max-width:200px;max-height:140px;border-radius:12px;object-fit:cover;box-shadow:0 4px 10px rgba(0,0,0,.18);}
        .eaa-att-chip{padding:4px 9px;border-radius:10px;background:#D8D7D2;font-size:.7rem;box-shadow:inset 0 2px 4px rgba(0,0,0,.18);}
        .eaa-gen-img-box{margin-top:10px;display:flex;flex-direction:column;gap:8px;}
        .eaa-gen-img-box img{max-width:100%;max-height:380px;border-radius:14px;box-shadow:0 10px 24px rgba(0,0,0,.22);object-fit:contain;background:#111;}
        .eaa-gen-img-actions{display:flex;gap:8px;}
        .eaa-code-wrap{margin:8px 0;border-radius:12px;overflow:hidden;background:#F4F3EF;box-shadow:inset 0 2px 6px rgba(0,0,0,.14);}
        .eaa-code-head{display:flex;justify-content:space-between;align-items:center;padding:5px 10px;background:#E2E0DB;font-size:.68rem;}
        .eaa-code-wrap pre{margin:0;padding:10px;overflow-x:auto;font-size:.78rem;line-height:1.45;}
        .eaa-inline-code{background:#E2E0DB;padding:1px 5px;border-radius:5px;font-size:.82em;}
        .eaa-tbl-wrap{overflow-x:auto;margin:8px 0;}
        .eaa-tbl{border-collapse:collapse;width:100%;font-size:.78rem;}
        .eaa-tbl th,.eaa-tbl td{border:1px solid #C8C5BE;padding:5px 8px;text-align:left;}
        .eaa-composer{padding:12px 14px;border-top:1px solid rgba(0,0,0,.08);display:flex;flex-direction:column;gap:8px;}
        .eaa-composer.dragover{outline:3px dashed #FD7979;outline-offset:-4px;}
        .eaa-comp-bar{display:flex;gap:6px;flex-wrap:wrap;align-items:center;justify-content:space-between;}
        .eaa-comp-row{display:flex;gap:8px;align-items:flex-end;}
        .eaa-send{border:none;border-radius:26px;padding:11px 18px;font-weight:800;font-size:.8rem;color:#FFF;cursor:pointer;white-space:nowrap;background:linear-gradient(180deg,#FFC2C2,#FD7979 40%,#D95050);box-shadow:0 4px 0 #B83B3B,6px 10px 16px rgba(217,80,80,.3);}
        .eaa-send.is-stop{background:linear-gradient(180deg,#FCA5A5,#DC2626 50%,#991B1B);box-shadow:0 4px 0 #7F1D1D;}
        .eaa-pending{display:flex;gap:6px;flex-wrap:wrap;}
        .eaa-retry-bar{display:flex;align-items:center;gap:10px;padding:8px 12px;border-radius:12px;background:#FEE2E2;color:#991B1B;align-self:flex-start;}
        .eaa-settings-modal{position:fixed;inset:0;background:rgba(0,0,0,.42);z-index:1200;display:flex;align-items:center;justify-content:center;padding:16px;}
        .eaa-settings-card{width:100%;max-width:440px;border-radius:22px;padding:20px;background:linear-gradient(160deg,#FCFBF9,#E8E7E3 48%,#D2D0CA);box-shadow:inset 0 2px 0 #FFF,0 10px 0 #ABA8A0,0 24px 48px rgba(0,0,0,.45);display:flex;flex-direction:column;gap:12px;}
      </style>

      <div class="eaa-shell">
        <aside class="eaa-sidebar">
          <button type="button" class="eaa-send" id="eaa-new-chat" style="width:100%;">+ New Chat</button>
          <input type="search" id="eaa-search" class="eaa-search" placeholder="Search chat history..." value="${esc(searchQuery)}" />
          <div class="eaa-conv-list">
            ${conversations.length ? conversations.map((c) => `
              <div class="eaa-conv-row ${c.id === activeConvId ? "active" : ""}" data-open-conv="${esc(c.id)}">
                <span class="eaa-conv-title" title="${esc(c.title)}">${esc(c.title)}</span>
                <button type="button" class="eaa-mini-btn" style="padding:3px 6px;" data-ren-conv="${esc(c.id)}" title="Rename">✎</button>
                <button type="button" class="eaa-mini-btn" style="padding:3px 6px;" data-del-conv="${esc(c.id)}" title="Delete">✕</button>
              </div>
            `).join("") : `<div class="mono text-muted" style="font-size:.72rem;padding:10px;">No saved chats yet. Start typing!</div>`}
          </div>
        </aside>

        <section class="eaa-main">
          <div class="eaa-head">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;">
              <button type="button" class="eaa-tool-btn" id="eaa-toggle-sb" title="Toggle History">☰</button>
              <strong style="font-size:.95rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(activeConv?.title || "New Conversation")}</strong>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="mono" style="font-size:.66rem;color:#0A7B56;font-weight:800;">● FREE AI (${esc(providerPref)})</span>
              <button type="button" class="eaa-tool-btn" id="eaa-open-settings">⚙ Settings</button>
            </div>
          </div>

          <div class="eaa-messages" id="eaa-messages"></div>

          <div class="eaa-composer" id="eaa-composer">
            ${pendingAtts.length ? `<div class="eaa-pending">${pendingAtts.map((a, i) => `
              <span class="eaa-att-chip mono">${a.kind === "image" ? "🖼" : (a.kind === "video" ? "🎬" : "📄")} ${esc(a.original_name)} <button type="button" data-rm-att="${i}" style="border:none;background:none;cursor:pointer;font-weight:800;">×</button></span>
            `).join("")}</div>` : ""}

            <div class="eaa-comp-bar">
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                <label class="eaa-tool-btn" style="cursor:pointer;">
                  <input type="file" id="eaa-img-up" accept=".jpg,.jpeg,.png,.webp" multiple hidden />
                  🖼 Image
                </label>
                <label class="eaa-tool-btn" style="cursor:pointer;">
                  <input type="file" id="eaa-doc-up" accept=".mp4,.mov,.mkv,.webm,.m4v,.pdf,.docx,.doc,.pptx,.ppt,.xlsx,.xls,.csv,.txt,.md,.json,.py,.js,.ts,.java,.html,.css" multiple hidden />
                  📎 Video / File
                </label>
                <button type="button" class="eaa-tool-btn ${imageMode ? "active" : ""}" id="eaa-img-mode-btn">✦ Generate Image</button>
                ${imageMode ? `
                  <select id="eaa-img-aspect" class="tk-select" style="width:auto;padding:4px 8px;font-size:.7rem;">
                    ${["1:1", "16:9", "9:16", "4:5"].map((ar) => `<option value="${ar}" ${imgAspect === ar ? "selected" : ""}>${ar}</option>`).join("")}
                  </select>
                  <select id="eaa-img-style" class="tk-select" style="width:auto;padding:4px 8px;font-size:.7rem;">
                    ${["natural", "photorealistic", "cinematic", "illustration", "poster", "wallpaper", "anime"].map((st) => `<option value="${st}" ${imgStyle === st ? "selected" : ""}>${st}</option>`).join("")}
                  </select>
                ` : ""}
              </div>
              <span class="mono" id="eaa-status" style="font-size:.68rem;color:#FD7979;"></span>
            </div>

            <div class="eaa-comp-row">
              <button type="button" class="eaa-tool-btn ${listening ? "active" : ""}" id="eaa-mic-btn" title="Voice Input (${esc(speechLang)})">🎤</button>
              <textarea id="eaa-input" class="eaa-input" rows="2" placeholder="${imageMode ? "Describe the image you want to generate..." : "Ask anything in English or Hinglish... (Shift+Enter for new line, drag & drop files here)"}"></textarea>
              <button type="button" class="eaa-send ${isStreaming ? "is-stop" : ""}" id="eaa-send-btn">${isStreaming ? "■ Stop" : (imageMode ? "✦ Generate" : "↑ Send")}</button>
            </div>
          </div>
        </section>
      </div>

      ${showSettings ? `
        <div class="eaa-settings-modal" id="eaa-settings-modal">
          <div class="eaa-settings-card">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <h3 style="margin:0;">AI Assistant Settings</h3>
              <button type="button" class="eaa-mini-btn" id="eaa-close-settings">✕</button>
            </div>
            <label style="font-size:.74rem;font-weight:700;">AI Provider (Free-First)
              <select id="eaa-set-prov" class="tk-select" style="margin-top:4px;">
                ${(providersMeta.length ? providersMeta : [
                  { id: "auto", name: "Auto (Best Available Free AI)" },
                  { id: "pollinations", name: "Pollinations Free AI (Zero Key)" },
                  { id: "groq", name: "Groq Free Tier (Llama 3.3 70B)" },
                  { id: "gemini", name: "Google Gemini Free Tier (2.0 Flash)" },
                  { id: "openrouter", name: "OpenRouter Free Models" },
                ]).map((p) => `<option value="${p.id}" ${providerPref === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}
              </select>
            </label>
            <label style="font-size:.74rem;font-weight:700;">Optional Provider API Key (session-only, never stored on server)
              <input type="password" id="eaa-set-key" class="eaa-input" style="margin-top:4px;" placeholder="Leave blank to use 100% Free Zero-Key AI" value="${esc(apiKeyOverride)}" />
            </label>
            <label style="font-size:.74rem;font-weight:700;">Voice / Speech Language
              <select id="eaa-set-lang" class="tk-select" style="margin-top:4px;">
                <option value="en-IN" ${speechLang === "en-IN" ? "selected" : ""}>English / Hinglish (India)</option>
                <option value="hi-IN" ${speechLang === "hi-IN" ? "selected" : ""}>Hindi (hi-IN)</option>
                <option value="en-US" ${speechLang === "en-US" ? "selected" : ""}>English (US)</option>
              </select>
            </label>
            <button type="button" class="eaa-send" id="eaa-save-settings">Save Settings</button>
          </div>
        </div>
      ` : ""}
    `;

    // Wire events
    hostEl.querySelector("#eaa-new-chat")?.addEventListener("click", createNewChat);
    hostEl.querySelector("#eaa-toggle-sb")?.addEventListener("click", () => { sidebarOpen = !sidebarOpen; render(); });
    hostEl.querySelector("#eaa-open-settings")?.addEventListener("click", () => { showSettings = true; render(); });
    hostEl.querySelector("#eaa-close-settings")?.addEventListener("click", () => { showSettings = false; render(); });
    hostEl.querySelector("#eaa-save-settings")?.addEventListener("click", () => {
      providerPref = hostEl.querySelector("#eaa-set-prov").value;
      apiKeyOverride = hostEl.querySelector("#eaa-set-key").value.trim();
      speechLang = hostEl.querySelector("#eaa-set-lang").value;
      localStorage.setItem("ea_ai_provider", providerPref);
      localStorage.setItem("ea_ai_lang", speechLang);
      sessionStorage.setItem("ea_ai_key_override", apiKeyOverride);
      showSettings = false;
      render();
    });

    const searchEl = hostEl.querySelector("#eaa-search");
    let stimer = null;
    searchEl?.addEventListener("input", () => {
      searchQuery = searchEl.value;
      clearTimeout(stimer);
      stimer = setTimeout(async () => { await loadConversations(searchQuery); render(); }, 220);
    });

    hostEl.querySelectorAll("[data-open-conv]").forEach((row) => row.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      openConversation(row.dataset.openConv);
    }));
    hostEl.querySelectorAll("[data-ren-conv]").forEach((b) => b.addEventListener("click", () => renameConv(b.dataset.renConv)));
    hostEl.querySelectorAll("[data-del-conv]").forEach((b) => b.addEventListener("click", () => deleteConv(b.dataset.delConv)));
    hostEl.querySelectorAll("[data-rm-att]").forEach((b) => b.addEventListener("click", () => {
      pendingAtts.splice(+b.dataset.rmAtt, 1);
      render();
    }));

    hostEl.querySelector("#eaa-img-up")?.addEventListener("change", (e) => uploadFiles(e.target.files));
    hostEl.querySelector("#eaa-doc-up")?.addEventListener("change", (e) => uploadFiles(e.target.files));
    hostEl.querySelector("#eaa-img-mode-btn")?.addEventListener("click", () => { imageMode = !imageMode; render(); });
    hostEl.querySelector("#eaa-img-aspect")?.addEventListener("change", (e) => { imgAspect = e.target.value; });
    hostEl.querySelector("#eaa-img-style")?.addEventListener("change", (e) => { imgStyle = e.target.value; });
    hostEl.querySelector("#eaa-mic-btn")?.addEventListener("click", toggleMic);
    hostEl.querySelector("#eaa-send-btn")?.addEventListener("click", () => {
      if (isStreaming) stopStreaming();
      else sendChatMessage();
    });
    hostEl.querySelector("#eaa-input")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        if (!isStreaming) sendChatMessage();
      }
    });

    // Drag & drop upload
    const compBox = hostEl.querySelector("#eaa-composer");
    compBox?.addEventListener("dragover", (e) => { e.preventDefault(); compBox.classList.add("dragover"); });
    compBox?.addEventListener("dragleave", () => compBox.classList.remove("dragover"));
    compBox?.addEventListener("drop", (e) => {
      e.preventDefault();
      compBox.classList.remove("dragover");
      if (e.dataTransfer?.files?.length) uploadFiles(e.dataTransfer.files);
    });

    renderMessages();
  }

  window.EA_AI_ASSISTANT = {
    async mount(el) {
      hostEl = el;
      await Promise.all([loadProviders(), loadConversations("")]);
      if (window.__eaPendingAiConvId) {
        const targetId = window.__eaPendingAiConvId;
        window.__eaPendingAiConvId = "";
        await openConversation(targetId);
        return;
      }
      render();
    },
    async openConversationById(id) {
      window.__eaPendingAiConvId = id;
      if (hostEl) {
        await loadConversations("");
        window.__eaPendingAiConvId = "";
        await openConversation(id);
      }
    },
  };
})();
