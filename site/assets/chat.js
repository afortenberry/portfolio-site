// Chat widgets for alvinfortenberry.com. No AWS credentials in the browser:
// each widget calls a public, throttled API Gateway endpoint.
//   data-mode="ask" -> "Ask about Alvin" (Amazon Bedrock), POST {text, history}
//   data-mode="lex" -> maintenance chatbot demo (Amazon Lex V2), POST {sessionId, text}
(function () {
  const LINK_RE = /(https?:\/\/[^\s)]+)/g;

  function setup(root) {
    const API_URL = root.dataset.api;
    if (!API_URL) return;
    const mode = root.dataset.mode;
    const panel = root.querySelector(".chat-panel");
    const log = root.querySelector(".chat-log");
    const form = root.querySelector("form");
    const input = form.querySelector("input");
    const sendBtn = form.querySelector("button");
    const toggle = root.querySelector(".chat-toggle");
    const sessionId = "web-" + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
    const history = [];
    let greeted = false;

    root.classList.add("ready");
    document.body.classList.add("chat-ready-" + mode);

    function add(text, who) {
      const p = document.createElement("p");
      p.className = "msg " + who;
      // Render URLs as links safely (text nodes + anchor elements, never innerHTML).
      text.split(LINK_RE).forEach((part, i) => {
        if (i % 2 === 1) {
          const a = document.createElement("a");
          a.href = part; a.textContent = part.includes("linkedin") ? "LinkedIn" : part;
          a.target = "_blank"; a.rel = "noopener";
          p.appendChild(a);
        } else if (part) {
          p.appendChild(document.createTextNode(part));
        }
      });
      log.appendChild(p);
      log.scrollTop = log.scrollHeight;
      return p;
    }

    function open() {
      document.querySelectorAll(".chat-widget.open").forEach((w) => w !== root && w.dispatchEvent(new Event("chat:close")));
      hideTeaser(true);
      panel.hidden = false;
      root.classList.add("open");
      if (!greeted) {
        add(root.dataset.greeting, "bot");
        greeted = true;
      }
      input.focus();
    }
    function close() {
      panel.hidden = true;
      root.classList.remove("open");
    }

    // Teaser bubble: a small prompt beside the button (not the full chat), once per visit.
    let teaser = null;
    function hideTeaser(remember) {
      if (teaser) { teaser.remove(); teaser = null; }
      if (remember) { try { sessionStorage.setItem("teaserSeen", "1"); } catch (_) {} }
    }
    if (mode === "ask" && toggle) {
      let seen = false;
      try { seen = sessionStorage.getItem("teaserSeen") === "1"; } catch (_) {}
      if (!seen) {
        setTimeout(() => {
          if (root.classList.contains("open") || document.querySelector(".chat-widget.open")) return;
          teaser = document.createElement("div");
          teaser.className = "chat-teaser";
          teaser.setAttribute("role", "status");
          const msg = document.createElement("button");
          msg.type = "button";
          msg.className = "chat-teaser-msg";
          msg.textContent = "👋 Hi! Can I answer any questions about Alvin for you?";
          msg.addEventListener("click", () => { hideTeaser(true); open(); });
          const x = document.createElement("button");
          x.type = "button";
          x.className = "chat-teaser-close";
          x.setAttribute("aria-label", "Dismiss");
          x.textContent = "✕";
          x.addEventListener("click", () => hideTeaser(true));
          teaser.append(msg, x);
          root.appendChild(teaser);
        }, 3000);
      }
    }

    root.addEventListener("chat:close", close);
    document.querySelectorAll(`[data-open-chat="${mode}"]`).forEach((el) =>
      el.addEventListener("click", (e) => { e.preventDefault(); open(); })
    );
    if (toggle) toggle.addEventListener("click", () => (panel.hidden ? open() : close()));
    root.querySelector(".chat-close").addEventListener("click", close);
    root.querySelectorAll("[data-suggest]").forEach((b) =>
      b.addEventListener("click", () => { input.value = b.textContent; form.requestSubmit(); })
    );

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const max = mode === "ask" ? 400 : 200;
      const text = input.value.trim().slice(0, max);
      if (!text) return;
      add(text, "you");
      input.value = "";
      sendBtn.disabled = true;
      const typing = add("…", "bot typing");
      const body = mode === "ask" ? { text, history: history.slice(-6) } : { sessionId, text };
      try {
        const res = await fetch(API_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        typing.remove();
        if (res.status === 429) {
          add("Lots of people are chatting right now. Please try again in a few seconds.", "bot");
        } else if (!res.ok) {
          add("Sorry, something went wrong. Please try again.", "bot");
        } else {
          const data = await res.json();
          if (mode === "ask") {
            add(data.answer, "bot");
            history.push({ role: "user", text }, { role: "assistant", text: data.answer });
          } else {
            (data.messages && data.messages.length ? data.messages : ["(no response)"]).forEach((m) => add(m, "bot"));
          }
        }
      } catch (err) {
        typing.remove();
        add("I couldn't reach the server. Please try again.", "bot");
      } finally {
        sendBtn.disabled = false;
        input.focus();
      }
    });
  }

  document.querySelectorAll(".chat-widget").forEach(setup);
})();
