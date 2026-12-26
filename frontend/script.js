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
  steps.forEach((li, i) => { li.className = i < done ? "done" : running && i === done ? "active" : ""; });
  $("fill").style.width = `${done * 20}%`;
}

// Model output is only added as text nodes, so it cannot inject HTML.
function inline(el, text) {
  text.replace(/\*\*/g, "").split(/(https?:\/\/[^\s)\]]+)/).forEach((part, i) => {
    if (i % 2) {
      const a = Object.assign(document.createElement("a"), { href: part, textContent: part, target: "_blank", rel: "noopener" });
      el.append(a);
    } else el.append(part);
  });
}

function show(key) {
  current = key;
  let list = null;
  $("output").replaceChildren();
  for (const line of result[key].split("\n").filter((l) => l.trim())) {
    const heading = line.match(/^(#{1,3})\s+(.*)/);
    const bullet = line.match(/^\s*(?:[-*]|\d+\.)\s+(.*)/);
    const el = document.createElement(heading ? `h${heading[1].length + 1}` : bullet ? "li" : "p");
    inline(el, heading ? heading[2] : bullet ? bullet[1] : line);
    if (bullet) {
      if (!list) { list = document.createElement("ul"); $("output").append(list); }
      list.append(el);
    } else { list = null; $("output").append(el); }
  }
  tabs.forEach((t) => t.setAttribute("aria-pressed", t.dataset.key === key));
  $("words").textContent = `${result[key].trim().split(/\s+/).length} words`;
}

function open(report) {
  result = report;
  $("empty").hidden = true;
  $("report").hidden = false;
  show("article");
}

function renderHistory() {
  const items = store.get("reports", []);
  $("history").replaceChildren(...items.map((item) => {
    const button = Object.assign(document.createElement("button"), { className: "item", textContent: item.topic });
    button.onclick = () => { open(item.result); $("workspace").scrollIntoView(); };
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
  const start = Date.now();
  const clock = setInterval(() => { $("timer").textContent = `Working, ${Math.round((Date.now() - start) / 1000)}s`; }, 1000);
  $("go").disabled = true;
  $("message").textContent = "The crew is working. This can take a few minutes.";
  progress(0, true);
  try {
    const { id } = await api("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic }),
    });
    let job;
    do {
      await new Promise((r) => setTimeout(r, 3000));
      job = await api(`/api/jobs/${id}`);
      progress(job.step, job.status === "running");
    } while (job.status === "running");
    if (job.status === "failed") throw new Error("Generation failed. Check the terminal and your API keys.");
    store.set("reports", [{ topic, result: job.result }, ...store.get("reports", [])].slice(0, 6));
    renderHistory();
    open(job.result);
    $("message").textContent = "Your report is ready. Check the sources before publishing.";
    $("timer").textContent = "Done";
    $("workspace").scrollIntoView();
  } catch (error) {
    progress(0, false);
    $("message").textContent = error.message;
    $("timer").textContent = "Stopped";
  } finally {
    clearInterval(clock);
    $("go").disabled = false;
  }
});

tabs.forEach((t) => { t.onclick = () => show(t.dataset.key); });
document.querySelectorAll("#chips button").forEach((b) => { b.onclick = () => { $("topic").value = b.textContent; $("topic").focus(); }; });
$("theme").onclick = () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
$("copy").onclick = async () => {
  try { await navigator.clipboard.writeText(result[current]); $("message").textContent = "Copied."; }
  catch { $("message").textContent = "Could not copy. Select the text and copy it."; }
};
$("download").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([[result.article, "---", result.seo].join("\n\n")], { type: "text/markdown" }));
  link.download = "report.md";
  link.click();
  URL.revokeObjectURL(link.href);
};

setTheme(store.get("theme", "light"));
renderHistory();
