// Chat widget for the maintenance request chatbot (Amazon Lex V2).
// Talks to a public API Gateway endpoint; no AWS credentials in the browser.
(function () {
  const root = document.getElementById("chatbot");
  if (!root) return;
  const API_URL = root.dataset.api;
  if (!API_URL) return;
  document.body.classList.add("chat-ready");

  const panel = root.querySelector(".chat-panel");
  const log = root.querySelector(".chat-log");
  const form = root.querySelector("form");
  const input = form.querySelector("input");
  const sendBtn = form.querySelector("button");
  const sessionId = "web-" + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
  let greeted = false;

  function add(text, who) {
    const p = document.createElement("p");
    p.className = "msg " + who;
    p.textContent = text;
    log.appendChild(p);
    log.scrollTop = log.scrollHeight;
    return p;
  }

  function open() {
    panel.hidden = false;
    root.classList.add("open");
    if (!greeted) {
      add("Hi! I'm a demo maintenance assistant built on Amazon Lex. Try: \"my kitchen sink is leaking\" or \"check ticket 1001\".", "bot");
      greeted = true;
    }
    input.focus();
  }

  function close() {
    panel.hidden = true;
    root.classList.remove("open");
  }

  document.querySelectorAll("[data-open-chat]").forEach((el) =>
    el.addEventListener("click", (e) => { e.preventDefault(); open(); })
  );
  root.querySelector(".chat-toggle").addEventListener("click", () => (panel.hidden ? open() : close()));
  root.querySelector(".chat-close").addEventListener("click", close);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = input.value.trim().slice(0, 200);
    if (!text) return;
    add(text, "you");
    input.value = "";
    sendBtn.disabled = true;
    const typing = add("…", "bot typing");
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, text }),
      });
      typing.remove();
      if (res.status === 429) {
        add("Lots of people are chatting right now. Please try again in a few seconds.", "bot");
      } else if (!res.ok) {
        add("Sorry, something went wrong. Please try again.", "bot");
      } else {
        const data = await res.json();
        (data.messages && data.messages.length ? data.messages : ["(no response)"]).forEach((m) => add(m, "bot"));
      }
    } catch (err) {
      typing.remove();
      add("I couldn't reach the server. Please try again.", "bot");
    } finally {
      sendBtn.disabled = false;
      input.focus();
    }
  });
})();
