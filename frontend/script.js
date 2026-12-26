const $ = (id) => document.getElementById(id);
const steps = [...document.querySelectorAll("#steps li")];
const tabs = [...document.querySelectorAll(".tab")];
let result = null, current = "article";

const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ } },
};

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  $("theme").textContent = theme === "dark" ? "Light mode" : "Dark mode";
  store.set("theme", theme);
}

function progress(done, running) {
  steps.forEach((li, i) => {
    li.className = i < done ? "done" : running && i === done ? "active" : "";
    li.setAttribute("aria-current", running && i === done ? "step" : "false");
  });
  $("fill").style.width = `${done * 20}%`;
}

function inline(el, text) {
  text.replace(/\*\*/g, "").split(/(https?:\/\/[^\s)\]]+)/).forEach((part, i) => {
    if (i % 2) {
      try {
        const url = new URL(part);
        if (url.protocol === "http:" || url.protocol === "https:") {
          const a = Object.assign(document.createElement("a"), { href: url.href, textContent: part, target: "_blank", rel: "noopener noreferrer" });
          el.append(a);
        } else el.append(part);
      } catch { el.append(part); }
    } else el.append(part);
  });
}

function show(key) {
  current = key;
  $("output").replaceChildren();
  let list = null;
  const content = result[key] || "No content was generated for this section.";
  for (const line of content.split("\n").filter((l) => l.trim())) {
    const heading = line.match(/^(#{1,3})\s+(.*)/);
    const bullet = line.match(/^\s*(?:[-*]|\d+\.)\s+(.*)/);
    const el = document.createElement(heading ? `h${heading[1].length + 1}` : bullet ? "li" : "p");
    inline(el, heading ? heading[2] : bullet ? bullet[1] : line);
    if (bullet) {
      if (!list) { list = document.createElement("ul"); $("output").append(list); }
      list.append(el);
    } else { list = null; $("output").append(el); }
  }
  tabs.forEach((t) => t.setAttribute("aria-pressed", String(t.dataset.key === key)));
  $("words").textContent = `${content.trim().split(/\s+/).length} words`;
}

function open(report, topic = "Generated report") {
  result = report;
  $("empty").hidden = true;
  $("report").hidden = false;
  $("report-title").textContent = topic;
  $("quality-note").textContent = report.verification_note || "Review source claims before publication.";
  show("article");
}

function renderHistory() {
  const items = store.get("reports", []);
  $("history").replaceChildren(...items.map((item) => {
    const button = Object.assign(document.createElement("button"), { className: "item", textContent: item.topic });
    button.type = "button";
    button.onclick = () => { open(item.result, item.topic); $("workspace").scrollIntoView(); };
    return button;
  }));
  if (!items.length) $("history").textContent = "No reports yet.";
}

async function api(url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Request failed. Try again.");
  return data;
}

$("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const topic = $("topic").value.trim();
  const target_audience = $("audience").value.trim() || "General audience";
  const start = Date.now();
  const clock = setInterval(() => { $("timer").textContent = `Working · ${Math.round((Date.now() - start) / 1000)}s`; }, 1000);
  $("go").disabled = true;
  $("message").textContent = "Your five agents are collaborating. This may take a few minutes.";
  progress(0, true);
  try {
    const { id } = await api("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic, target_audience }),
    });
    let job;
    do {
      await new Promise((resolve) => setTimeout(resolve, 2500));
      job = await api(`/api/jobs/${id}`);
      progress(job.step, job.status === "running");
    } while (job.status === "running");
    if (job.status === "failed") throw new Error(job.error || "Generation failed. Check the server logs and API keys.");
    store.set("reports", [{ topic, result: job.result }, ...store.get("reports", [])].slice(0, 6));
    renderHistory();
    open(job.result, topic);
    $("message").textContent = "Report ready. Review the research sources before publishing.";
    $("timer").textContent = "Complete";
    $("workspace").scrollIntoView({ behavior: "smooth" });
  } catch (error) {
    progress(0, false);
    $("message").textContent = error.message;
    $("timer").textContent = "Stopped";
  } finally {
    clearInterval(clock);
    $("go").disabled = false;
  }
});

tabs.forEach((tab) => { tab.onclick = () => show(tab.dataset.key); });
document.querySelectorAll("#chips button").forEach((button) => {
  button.onclick = () => { $("topic").value = button.textContent; $("topic").focus(); };
});
$("theme").onclick = () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
$("copy").onclick = async () => {
  try { await navigator.clipboard.writeText(result[current]); $("message").textContent = "Section copied."; }
  catch { $("message").textContent = "Could not copy. Select the text and copy it."; }
};
$("download").onclick = () => {
  if (!result) return;
  const sections = ["# Content Crew Report", "## Article", result.article, "## Strategy", result.outline, "## Research", result.research, "## SEO", result.seo, "## Verification", result.verification_note || ""];
  const url = URL.createObjectURL(new Blob([sections.join("\n\n")], { type: "text/markdown;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "content-crew-report.md";
  link.click();
  URL.revokeObjectURL(url);
};

setTheme(store.get("theme", "light"));
renderHistory();
