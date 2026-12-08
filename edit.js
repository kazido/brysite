/* Local edit mode: only loaded on localhost with ?edit. Click any highlighted text, type, it saves to content/site.json. */
(function () {
  const style = document.createElement("style");
  style.textContent = "[data-cms],[data-cms-details] td{outline:1px dashed #e8a;cursor:text}[data-cms]:focus,[data-cms-details] td:focus{outline:2px solid #e48;background:rgba(255,200,230,.25)}#edit-status{position:fixed;right:10px;bottom:10px;background:#222;color:#fff;padding:4px 10px;border-radius:4px;font:12px sans-serif;z-index:99}";
  document.head.appendChild(style);
  const status = document.createElement("div");
  status.id = "edit-status";
  status.textContent = "Edit mode: click dashed text";
  document.body.appendChild(status);

  const els = document.querySelectorAll("[data-cms],[data-cms-details] td");
  els.forEach((n) => n.setAttribute("contenteditable", "plaintext-only"));

  function collect() {
    const out = {};
    document.querySelectorAll("[data-cms]").forEach((n) => { out[n.dataset.cms] = n.textContent.trim(); });
    const t = document.querySelector("[data-cms-details]");
    if (t) out[t.dataset.cmsDetails] = [...t.querySelectorAll("tr")].map((tr) => ({ label: tr.cells[0].textContent.trim(), value: tr.cells[1].textContent.trim() }));
    return out;
  }
  let timer;
  document.addEventListener("input", () => {
    status.textContent = "Saving...";
    clearTimeout(timer);
    timer = setTimeout(() => {
      fetch("/__save", { method: "POST", body: JSON.stringify(collect()) })
        .then((r) => { status.textContent = r.ok ? "Saved to content/site.json" : "Save failed"; })
        .catch(() => { status.textContent = "Save failed"; });
    }, 400);
  });
})();
