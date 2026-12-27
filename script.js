(() => {
  "use strict";
  const STORAGE_KEY = "meu-perfil-curriculo-v1";
  const form = document.getElementById("resumeForm");
  const preview = document.getElementById("resumePreview");
  const toast = document.getElementById("toast");
  const lists = {
    experience: document.getElementById("experienceList"),
    skill: document.getElementById("skillList"),
    education: document.getElementById("educationList"),
    certification: document.getElementById("certificationList"),
    language: document.getElementById("languageList"),
    project: document.getElementById("projectList")
  };
  const templates = {
    experience: [["role","Cargo"],["company","Empresa"],["period","Período"],["description","Atividades e resultados","textarea"]],
    skill: [["name","Skill / palavra-chave"],["category","Categoria (opcional)"]],
    education: [["course","Curso / formação"],["institution","Instituição"],["period","Período"]],
    certification: [["name","Curso / certificação"],["institution","Instituição / emissor"],["period","Ano ou período"]],
    language: [["name","Idioma"],["level","Nível"]],
    project: [["name","Nome do projeto"],["url","Link (opcional)"],["description","Descrição e tecnologias","textarea"]]
  };
  let toastTimer;

  function notify(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 3200);
  }
  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  }
  function getFormData() {
    const data = {};
    [...form.elements].forEach(el => {
      if (!el.name || el.closest(".repeat-card")) return;
      data[el.name] = el.type === "checkbox" ? el.checked : el.value;
    });
    Object.keys(lists).forEach(type => {
      data[type] = [...lists[type].querySelectorAll(".repeat-card")].map(card => {
        const item = {};
        card.querySelectorAll("[data-field]").forEach(el => item[el.dataset.field] = el.value);
        return item;
      });
    });
    return data;
  }
  function setField(name, value) {
    const el = form.elements.namedItem(name);
    if (!el) return;
    if (el.type === "checkbox") el.checked = Boolean(value);
    else el.value = value ?? "";
  }
  function addItem(type, values = {}) {
    const card = document.createElement("div");
    card.className = "repeat-card";
    const fields = templates[type];
    card.innerHTML = `<button type="button" class="remove-item" aria-label="Remover item">Remover ×</button>` +
      fields.map(([key,label,kind]) => `<label>${label}${kind === "textarea" ? `<textarea data-field="${key}" rows="3" maxlength="1200"></textarea>` : `<input data-field="${key}" type="${key === "url" ? "url" : "text"}" maxlength="300">`}</label>`).join("");
    card.querySelectorAll("[data-field]").forEach(el => {
      el.value = values[el.dataset.field] || "";
      el.addEventListener("input", scheduleSave);
      el.addEventListener("blur", () => checkSensitive(el));
    });
    card.querySelector(".remove-item").addEventListener("click", () => {
      card.remove(); saveAndRender();
    });
    lists[type].appendChild(card);
  }
  function renderLists(data = {}) {
    Object.keys(lists).forEach(type => {
      lists[type].innerHTML = "";
      (Array.isArray(data[type]) ? data[type] : []).forEach(item => addItem(type, item));
    });
  }
  function saveLocal() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(getFormData()));
      document.getElementById("saveStatus").textContent = "Salvo neste navegador";
    } catch (error) {
      document.getElementById("saveStatus").textContent = "Não foi possível salvar";
      notify("Não foi possível salvar no navegador. Exporte um backup.");
    }
  }
  let saveTimer;
  function scheduleSave() {
    document.getElementById("saveStatus").textContent = "Salvando…";
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveAndRender, 350);
  }
  function saveAndRender() {
    saveLocal();
    renderPreview();
  }
  function loadData(data) {
    Object.entries(data || {}).forEach(([key,value]) => {
      if (lists[key]) return;
      if (typeof value === "string" || typeof value === "boolean") setField(key, value);
    });
    renderLists(data || {});
    renderPreview();
  }
  function textSection(title, content) {
    if (!content || !String(content).trim()) return "";
    return `<section class="cv-section"><h3>${escapeHtml(title)}</h3><p>${escapeHtml(content)}</p></section>`;
  }
  function renderItems(title, items, type) {
    const valid = (items || []).filter(item => Object.values(item).some(v => String(v || "").trim()));
    if (!valid.length) return "";
    if (type === "skill") {
      return `<section class="cv-section"><h3>${escapeHtml(title)}</h3><div class="skill-tags">${valid.map(item => `<span class="skill-tag">${escapeHtml(item.name)}${item.category ? " · " + escapeHtml(item.category) : ""}</span>`).join("")}</div></section>`;
    }
    return `<section class="cv-section"><h3>${escapeHtml(title)}</h3>${valid.map(item => {
      const heading = item.role || item.course || item.name || "";
      const sub = [item.company || item.institution || item.level || "", item.period || ""].filter(Boolean).join(" · ");
      const description = [item.description, item.url].filter(Boolean).join("\n");
      return `<div class="cv-item">${heading ? `<div class="cv-item-title">${escapeHtml(heading)}</div>` : ""}${sub ? `<div class="cv-item-meta">${escapeHtml(sub)}</div>` : ""}${description ? `<p class="cv-item-desc">${escapeHtml(description)}</p>` : ""}</div>`;
    }).join("")}</section>`;
  }
  function renderPreview() {
    const d = getFormData();
    const contacts = [];
    if (!d.hideEmail && d.email) contacts.push(d.email);
    if (!d.hidePhone && d.phone) contacts.push(d.phone);
    if (d.linkedin) contacts.push(d.linkedin);
    if (d.location) contacts.push(d.location);
    const hasContent = Object.values(d).some(v => Array.isArray(v) ? v.length : typeof v === "string" && v.trim());
    if (!hasContent) {
      preview.innerHTML = `<div class="empty-preview"><div class="empty-icon">✳</div><h2>Seu currículo aparecerá aqui</h2><p>Preencha os campos ao lado. A prévia é atualizada automaticamente.</p></div>`;
      return;
    }
    preview.innerHTML = `
      <header class="cv-header">
        <h1 class="cv-name">${escapeHtml(d.fullName || "Seu nome completo")}</h1>
        ${d.headline ? `<p class="cv-headline">${escapeHtml(d.headline)}</p>` : ""}
        ${contacts.length ? `<p class="cv-contact">${contacts.map(escapeHtml).join("　|　")}</p>` : ""}
      </header>
      ${textSection("Resumo profissional", d.summary)}
      ${textSection("Objetivo profissional", d.objective)}
      ${renderItems("Experiência profissional", d.experience, "experience")}
      ${renderItems("Competências e palavras-chave", d.skill, "skill")}
      ${renderItems("Formação acadêmica", d.education, "education")}
      ${renderItems("Cursos e certificações", d.certification, "certification")}
      ${renderItems("Idiomas", d.language, "language")}
      ${renderItems("Projetos e portfólio", d.project, "project")}
      ${textSection("Informações adicionais", d.additional)}
    `;
  }
  const sensitivePatterns = [
    {name:"CPF", regex:/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/},
    {name:"CNPJ", regex:/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/},
    {name:"RG/documento", regex:/\b(?:RG|identidade|documento)\s*[:#-]?\s*[\w.-]{5,}/i},
    {name:"dados bancários", regex:/\b(?:ag[eê]ncia|conta banc[aá]ria|chave\s*pix)\s*[:#-]?\s*[\w.@+-]{4,}/i},
    {name:"informação de saúde", regex:/\b(?:diagn[oó]stico|medica[cç][aã]o|prontu[aá]rio|tratamento m[eé]dico)\b/i},
    {name:"senha/código de acesso", regex:/\b(?:senha|password|token de acesso)\s*[:=]\s*\S+/i}
  ];
  function checkSensitive(el) {
    const value = el.value || "";
    const matches = sensitivePatterns.filter(p => p.regex.test(value));
    const old = el.parentElement.querySelector(".sensitive-warning");
    if (old) old.remove();
    if (!matches.length) return;
    const warning = document.createElement("div");
    warning.className = "sensitive-warning";
    warning.innerHTML = `<strong>⚠ Atenção: possível dado sensível</strong>Foi identificado um padrão semelhante a ${matches.map(m => escapeHtml(m.name)).join(", ")}. O campo continuará disponível para edição. Avalie se essa informação é realmente necessária em um currículo.`;
    el.insertAdjacentElement("afterend", warning);
  }
  function exportJson() {
    const blob = new Blob([JSON.stringify({app:"Meu Perfil — Currículo",version:1,exportedAt:new Date().toISOString(),data:getFormData()},null,2)],{type:"application/json"});
    downloadBlob(blob, "backup-curriculo-meu-perfil.json");
    notify("Backup JSON exportado.");
  }
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function exportText() {
    const d = getFormData();
    const lines = [];
    const push = (s="") => lines.push(s);
    push(d.fullName); push(d.headline); push([d.location,(!d.hideEmail && d.email),(!d.hidePhone && d.phone),d.linkedin].filter(Boolean).join(" | "));
    [["RESUMO PROFISSIONAL",d.summary],["OBJETIVO",d.objective]].forEach(([h,v])=>{if(v){push();push(h);push(v);}});
    const groups = [["EXPERIÊNCIA PROFISSIONAL",d.experience],["SKILLS E PALAVRAS-CHAVE",d.skill],["FORMAÇÃO ACADÊMICA",d.education],["CURSOS E CERTIFICAÇÕES",d.certification],["IDIOMAS",d.language],["PROJETOS",d.project]];
    groups.forEach(([heading,items])=>{if(items?.length){push();push(heading);items.forEach(item=>{Object.values(item).filter(Boolean).forEach(v=>push(v));push();});}});
    if(d.additional){push();push("INFORMAÇÕES ADICIONAIS");push(d.additional);}
    downloadBlob(new Blob([lines.join("\n")],{type:"text/plain;charset=utf-8"}),"curriculo-meu-perfil.txt");
    notify("Arquivo de texto exportado.");
  }
  document.querySelectorAll("[data-add]").forEach(btn => btn.addEventListener("click", () => {
    addItem(btn.dataset.add); scheduleSave();
  }));
  form.addEventListener("input", event => {
    if (event.target.matches("input,textarea")) scheduleSave();
  });
  form.addEventListener("change", event => {
    if (event.target.matches('input[type="checkbox"]')) scheduleSave();
  });
  form.addEventListener("focusout", event => {
    if (event.target.matches("input:not([type=checkbox]),textarea")) checkSensitive(event.target);
  });
  document.getElementById("exportJsonBtn").addEventListener("click", exportJson);
  document.getElementById("exportTxtBtn").addEventListener("click", exportText);
  document.getElementById("printBtn").addEventListener("click", () => { renderPreview(); window.print(); });
  document.getElementById("previewBtn").addEventListener("click", () => { renderPreview(); notify("Prévia atualizada."); });
  document.getElementById("clearBtn").addEventListener("click", () => {
    if (!confirm("Tem certeza de que deseja apagar todos os dados salvos neste navegador? Faça um backup antes, se necessário.")) return;
    localStorage.removeItem(STORAGE_KEY); form.reset(); renderLists({}); renderPreview();
    document.getElementById("saveStatus").textContent = "Dados locais apagados";
    notify("Dados locais apagados.");
  });
  document.getElementById("importFile").addEventListener("change", async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const data = parsed.data && typeof parsed.data === "object" ? parsed.data : parsed;
      if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Formato inválido");
      if (!confirm("Importar este backup substituirá os dados atualmente preenchidos. Deseja continuar?")) return;
      form.reset(); loadData(data); saveLocal(); notify("Backup importado com sucesso.");
    } catch (error) { notify("Não foi possível importar. Verifique se o arquivo JSON é válido."); }
    finally { event.target.value = ""; }
  });
  const importButton = document.createElement("button");
  importButton.type = "button"; importButton.className = "button button-outline";
  importButton.textContent = "↑ Importar backup";
  importButton.addEventListener("click", () => document.getElementById("importFile").click());
  document.querySelector(".hero-actions").prepend(importButton);
  document.getElementById("year").textContent = new Date().getFullYear();
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) loadData(JSON.parse(saved));
    else renderPreview();
  } catch { renderPreview(); notify("Não foi possível recuperar os dados salvos."); }
})();

/*==========================================
 TRAVAR A CÓPIA CONTEÚDO COM REF. AUTOR 
      bY: IRAÊ CÉSAR BRANDÃO - 05-2026
 ==========================================*/

//---------- BLOQUEAR CLIQUE DIREITO ----------
document.addEventListener('contextmenu', function(e) {
    e.preventDefault(); // Bloqueia o menu do botão direito
    alert("Copiar conteúdo não é permitido sem referência ao autor '© 2026 Iraê César Brandão - https://luckway.com.br' .");
});

// ---------- BLOQUEAR CTRL+C E CTRL+X ----------
document.addEventListener('keydown', function(e) {
    if (e.ctrlKey && (e.key === 'c' || e.key === 'x')) {
        e.preventDefault(); // Bloqueia copiar e recortar
        alert("Copiar/Recortar desativado. Cite o autor! '© 2026 Iraê César Brandão - https://luckway.com.br'");
    }
});