const state = {
  overview: null,
  currentView: 'dashboard',
  previousView: 'dashboard',
  currentDoc: null,
};

const dirLabels = {
  docs: '知识地图与规划 (docs)',
  notes: '技术知识卡与速查 (notes)',
  templates: '标准产品模板 (templates)',
  prompts: 'Prompt 资产库 (prompts)',
  playbooks: 'SOP 与 Skills (playbooks)',
  cases: '行业实战案例 (cases)',
  eval: '评测与实验手册 (eval)',
};

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const hitLabel = ok => ok
  ? '<span class="Label Label--success">命中</span>'
  : '<span class="Label Label--danger">未命中</span>';

const exactLabel = ok => ok
  ? '<span class="Label Label--success">正确</span>'
  : '<span class="Label Label--danger">失败</span>';

function renderInline(text, baseDir) {
  let s = esc(text);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
    if (/^https?:\/\//.test(href)) return `<a href="${href}" target="_blank" rel="noopener">${label}</a>`;
    const clean = href.split('#')[0];
    if (clean.endsWith('.md')) {
      const resolved = resolvePath(baseDir, clean);
      return `<a href="#" data-doc="${resolved}">${label}</a>`;
    }
    return label;
  });
  return s;
}

function resolvePath(baseDir, rel) {
  const stack = baseDir ? baseDir.split('/').filter(Boolean) : [];
  for (const part of rel.split('/')) {
    if (part === '.' || !part) continue;
    if (part === '..') stack.pop();
    else stack.push(part);
  }
  return stack.join('/');
}

function renderMarkdown(md, docPath) {
  const baseDir = docPath.includes('/') ? docPath.slice(0, docPath.lastIndexOf('/')) : '';
  const lines = md.split(/\r?\n/);
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^```|^~~~/.test(line)) {
      const fence = line.slice(0, 3);
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].startsWith(fence)) { buf.push(lines[i]); i++; }
      out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`);
      i++;
      continue;
    }
    if (/^\|/.test(line) && i + 1 < lines.length && /^\|[\s:-]+\|/.test(lines[i + 1])) {
      const row = r => r.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      const headers = row(line);
      i += 2;
      const body = [];
      while (i < lines.length && /^\|/.test(lines[i])) { body.push(row(lines[i])); i++; }
      out.push(`<table><thead><tr>${headers.map(h => `<th>${renderInline(h, baseDir)}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${r.map(c => `<td>${renderInline(c, baseDir)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
      continue;
    }
    const h = line.match(/^(#{1,3}) (.+)$/);
    if (h) { out.push(`<h${h[1].length}>${renderInline(h[2], baseDir)}</h${h[1].length}>`); i++; continue; }
    if (/^> /.test(line)) { out.push(`<blockquote>${renderInline(line.slice(2), baseDir)}</blockquote>`); i++; continue; }
    if (/^[-*] /.test(line)) {
      const items = [];
      while (i < lines.length && /^[-*] /.test(lines[i])) { items.push(`<li>${renderInline(lines[i].slice(2), baseDir)}</li>`); i++; }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }
    if (/^\d+\. /.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\. /.test(lines[i])) { items.push(`<li>${renderInline(lines[i].replace(/^\d+\. /, ''), baseDir)}</li>`); i++; }
      out.push(`<ol>${items.join('')}</ol>`);
      continue;
    }
    if (!line.trim()) { i++; continue; }
    out.push(`<p>${renderInline(line, baseDir)}</p>`);
    i++;
  }
  return out.join('\n');
}

function closeSidebar() {
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('navToggle')?.setAttribute('aria-expanded', 'false');
}

function setView(name, title) {
  if (state.currentView !== 'reader') state.previousView = state.currentView;
  state.currentView = name;
  document.querySelectorAll('.view').forEach(el => el.classList.remove('active'));
  document.getElementById(`view-${name}`).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === name));
  const navBtn = document.querySelector(`.nav-btn[data-view="${name}"]`);
  if (title) document.getElementById('viewTitle').textContent = title;
  const desc = document.getElementById('viewDesc');
  if (desc) {
    desc.textContent = name === 'reader'
      ? (state.currentDoc?.path || '')
      : (navBtn?.dataset.desc || '');
  }
  closeSidebar();
}

function updateProgressUI() {
  const { done, total } = state.overview.course;
  document.getElementById('miniProgressText').textContent = `${done} / ${total}`;
  document.getElementById('miniProgressBar').style.width = `${total ? Math.round((done / total) * 100) : 0}%`;
}

function renderDashboard() {
  const { docsCount, assetCount, course, llmConfigured } = state.overview;
  const pct = course.total ? Math.round((course.done / course.total) * 100) : 0;
  const el = document.getElementById('view-dashboard');
  el.innerHTML = `
    <div class="summary-strip">
      <div class="summary-item"><div class="stat-label">系统课程讲义</div><div class="stat-value">${course.total}</div><div class="stat-meta">全部模块</div></div>
      <div class="summary-item"><div class="stat-label">已完成实践</div><div class="stat-value">${course.done}</div><div class="stat-meta">${pct}%</div></div>
      <div class="summary-item"><div class="stat-label">可检索源文件</div><div class="stat-value">${docsCount}</div><div class="stat-meta">Markdown</div></div>
      <div class="summary-item"><div class="stat-label">非课程资产</div><div class="stat-value">${assetCount}</div><div class="stat-meta">模板与手册</div></div>
    </div>
    <div class="grid-2">
      <div class="box">
        <div class="box-header"><h2>八大模块实践进度</h2></div>
        <div class="box-body">
          ${course.modules.map(m => {
            const d = m.lessons.filter(l => l.done).length;
            const p = m.lessons.length ? Math.round((d / m.lessons.length) * 100) : 0;
            return `<div class="progress-row"><div class="progress-label"><span>${esc(m.name)}</span><span>${d}/${m.lessons.length}</span></div><div class="bar"><div class="bar-fill" style="width:${p}%"></div></div></div>`;
          }).join('')}
        </div>
      </div>
      <div class="box">
        <div class="box-header"><h2>快速入口</h2></div>
        <ul class="file-list">
          <li><a href="#" class="lesson-link" data-doc="docs/map.md">AI 产品经理知识地图</a><span class="asset-file">docs/map.md</span></li>
          <li><a href="#" class="lesson-link" data-doc="docs/roadmap.md">90 天进阶学习路线</a><span class="asset-file">docs/roadmap.md</span></li>
          <li><a href="#" class="lesson-link" data-doc="docs/assets.md">个人资产管理规范</a><span class="asset-file">docs/assets.md</span></li>
          <li><a href="#" class="lesson-link" data-doc="templates/prd.md">AI 产品 PRD 模板</a><span class="asset-file">templates/prd.md</span></li>
          <li><a href="#" class="lesson-link" data-doc="templates/decision.md">AI 产品决策卡模板</a><span class="asset-file">templates/decision.md</span></li>
          <li><a href="#" class="lesson-link" data-doc="templates/strategy.md">产品战略一页纸</a><span class="asset-file">templates/strategy.md</span></li>
        </ul>
        <div class="box-footer">当前模型状态：${llmConfigured ? '已配置外部 HTTPS 端点（支持带引用问答）' : '离线模式（Web 默认混合检索，不上传任何文档）'}</div>
      </div>
    </div>
  `;
}

function renderCourse() {
  const el = document.getElementById('view-course');
  el.innerHTML = state.overview.course.modules.map(m => {
    const doneCount = m.lessons.filter(l => l.done).length;
    return `
      <div class="box module-card">
        <div class="box-header module-head">
          <h3>${esc(m.name)}</h3>
          <span class="Label Label--secondary">${doneCount} / ${m.lessons.length}</span>
        </div>
        ${m.lessons.map(l => `
          <div class="lesson-row${l.done ? ' is-done' : ''}">
            <input type="checkbox" data-toggle="${l.id}" ${l.done ? 'checked' : ''} />
            <div>
              <a href="#" class="lesson-link" data-doc="${l.file}">${l.id} · ${esc(l.title)}</a>
              <div class="lesson-summary">${esc(l.summary)}</div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }).join('');
}

function renderSearch(initialQuery = '') {
  const el = document.getElementById('view-search');
  if (!el.innerHTML) {
    el.innerHTML = `
      <div class="search-box">
        <input id="searchInput" class="form-control" type="search" placeholder="输入关键词或问题，例如：幂等键、Cohen Kappa、HNSW、超额单价..." />
        <select id="searchMode" class="form-control"><option value="hybrid">混合检索 (RRF)</option><option value="bm25">BM25 关键词</option><option value="vector">离线向量余弦</option></select>
        <button class="btn btn-primary" id="searchBtn" type="button">离线检索</button>
        <button class="btn" id="askBtn" type="button">带引用问答</button>
      </div>
      <div id="searchResults"><div class="blankslate">直接检索本地 Markdown 原文，默认混合检索，完全离线。</div></div>
    `;
    document.getElementById('searchBtn').addEventListener('click', () => runSearch(false));
    document.getElementById('askBtn').addEventListener('click', () => runSearch(true));
    document.getElementById('searchInput').addEventListener('keydown', e => { if (e.key === 'Enter') runSearch(false); });
  }
  if (initialQuery) {
    document.getElementById('searchInput').value = initialQuery;
    runSearch(false);
  }
}

async function runSearch(ask) {
  const q = document.getElementById('searchInput').value.trim();
  const mode = document.getElementById('searchMode')?.value || 'hybrid';
  if (!q) return;
  const box = document.getElementById('searchResults');
  box.innerHTML = '<div class="blankslate">检索中...</div>';
  const res = ask
    ? await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q, mode }) })
    : await fetch(`/api/search?q=${encodeURIComponent(q)}&mode=${encodeURIComponent(mode)}`);
  const data = await res.json();
  if (!res.ok) { box.innerHTML = `<div class="flash flash-attention">${esc(data.error || '请求失败')}</div>`; return; }
  let html = '';
  if (ask && data.result) {
    html += data.result.answer
      ? `<div class="answer-box"><strong>模型草稿（请核对下方原文）：</strong>\n${esc(data.result.answer)}</div>`
      : `<div class="answer-box">当前仅返回原文（状态：<code>${esc(data.result.status)}</code>）。配置 <code>AIPMOS_ENDPOINT</code> 与 <code>AIPMOS_MODEL</code> 后可启用问答。</div>`;
  }
  if (!data.hits.length) {
    html += '<div class="blankslate">未找到匹配片段，请尝试课程术语或至少两个连续汉字。</div>';
  } else {
    html += data.hits.map((h, idx) => `
      <div class="box hit-card">
        <div class="hit-meta" data-doc="${esc(h.file)}">
          <span>[${idx + 1}] ${esc(h.file)}:${h.line} (${esc(h.mode || mode)}${h.channels ? ` · BM25#${h.channels.bm25Rank ?? "-"} / Vec#${h.channels.vectorRank ?? "-"}` : ""})</span>
          <span>阅读全文</span>
        </div>
        <pre class="hit-snippet">${esc(h.text)}</pre>
      </div>
    `).join('');
  }
  box.innerHTML = html;
}

function renderAssets() {
  const el = document.getElementById('view-assets');
  el.innerHTML = `<div class="grid-2">${Object.entries(state.overview.assets).map(([dir, files]) => `
    <div class="box">
      <div class="box-header"><h3>${esc(dirLabels[dir] || dir)}</h3><span class="Label Label--secondary">${files.length}</span></div>
      <ul class="asset-list">
        ${files.map(f => `
          <li>
            <a href="#" class="lesson-link" data-doc="${esc(f.file)}">${esc(f.title)}</a>
            <span class="asset-file">${esc(f.name)}</span>
          </li>
        `).join('')}
      </ul>
    </div>
  `).join('')}</div>`;
}

async function openDoc(docPath) {
  const res = await fetch(`/api/doc?path=${encodeURIComponent(docPath)}`);
  const data = await res.json();
  if (!res.ok) return alert(data.error || '无法读取文档');
  state.currentDoc = data;
  document.getElementById('readerPath').textContent = data.path;
  document.getElementById('readerContent').innerHTML = renderMarkdown(data.content, data.path);
  const heading = (data.content.match(/^#\s+(.+)$/m) || [])[1];
  setView('reader', heading || data.path);
  window.scrollTo({ top: 0 });
}

async function renderEval() {
  const el = document.getElementById('view-eval');
  el.innerHTML = '<div class="blankslate">正在运行检索基准（BM25 vs 哈希向量 vs Hybrid RRF）...</div>';
  const res = await fetch('/api/rag-eval');
  const data = await res.json();
  const modes = ['bm25', 'vector', 'hybrid'];
  el.innerHTML = `
    <div class="grid-4">
      ${modes.map(m => `
        <div class="card">
          <div class="stat-label">${m.toUpperCase()} Hit@3</div>
          <div class="stat-value">${data.summary[m].hitAt3}%</div>
          <div class="stat-meta">Hit@1 ${data.summary[m].hitAt1}% · MRR@3 ${data.summary[m].mrrAt3} · 拒答 ${data.summary[m].noAnswerOk}</div>
        </div>
      `).join('')}
      <div class="card">
        <div class="stat-label">查询条数</div>
        <div class="stat-value">${data.totalQueries}</div>
        <div class="stat-meta">精确、同义与无答案分层</div>
      </div>
    </div>
    <div class="box">
      <div class="box-header"><h3>逐题召回对比</h3></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>查询</th><th>类型</th><th>期望文件</th><th>BM25</th><th>Vector</th><th>Hybrid</th><th>Hybrid Top-1</th></tr></thead>
          <tbody>
            ${data.details.map(r => `
              <tr>
                <td>${esc(r.id)}</td>
                <td>${esc(r.query)}</td>
                <td>${esc(r.type)}</td>
                <td>${r.expectedFile ? `<a href="#" data-doc="${esc(r.expectedFile)}">${esc(r.expectedFile)}</a>` : '无答案'}</td>
                <td>${hitLabel(r.bm25)}</td>
                <td>${hitLabel(r.vector)}</td>
                <td>${hitLabel(r.hybrid)}</td>
                <td>${r.hybridTop1 ? `<a href="#" data-doc="${esc(r.hybridTop1)}">${esc(r.hybridTop1)}</a>` : '空'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function renderLab() {
  const el = document.getElementById('view-lab');
  const res = await fetch('/api/lab/models');
  const data = await res.json();
  el.innerHTML = `
    <div class="box mb-16">
      <div class="box-header"><h3>统一模型网关与多模型对比</h3></div>
      <div class="box-body stack">
        <p class="muted m-0">支持离线 Mock 模型池与已配置的 HTTPS OpenAI 兼容端点，实时对比延迟、Token 成本与主备故障降级。</p>
        <textarea id="labPrompt" class="lab-prompt" rows="3" placeholder="输入测试提示词，例如：请为企业知识库设计验收指标与护栏...">请为企业知识库设计验收指标与零容忍护栏</textarea>
        <div class="inline-fields">
          <label class="field-label">Temperature <input id="labTemp" class="lab-temp" type="number" min="0" max="1" step="0.1" value="0.2" /></label>
          <button class="btn btn-primary" id="labCompareBtn" type="button">多模型并行对比</button>
          <button class="btn" id="labFailoverBtn" type="button">模拟主模型超时降级</button>
        </div>
      </div>
    </div>
    <div id="labOutput"></div>
    <div class="box mt-16">
      <div class="box-header"><h3>去标识请求追踪日志 (Trace)</h3></div>
      <div class="box-body" id="labTraces"></div>
    </div>
  `;
  const renderTraces = (traces) => {
    const box = document.getElementById('labTraces');
    if (!traces || !traces.length) { box.innerHTML = '<p class="muted">暂无调用记录，点击上方按钮发起实验。</p>'; return; }
    box.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Trace ID</th><th>模型</th><th>状态</th><th>耗时</th><th>Tokens (In/Out)</th><th>费用 (元)</th></tr></thead><tbody>${traces.slice(0, 12).map(t => `<tr><td><code>${esc(t.traceId)}</code></td><td>${esc(t.modelId)}</td><td>${t.status === 'ok' ? '<span class="Label Label--success">ok</span>' : `<span class="Label Label--attention">${esc(t.error)}</span>`}</td><td>${t.latencyMs}ms</td><td>${t.inputTokens}/${t.outputTokens}</td><td>${t.cost}</td></tr>`).join('')}</tbody></table></div>`;
  };
  renderTraces(data.traces);

  document.getElementById('labCompareBtn').addEventListener('click', async () => {
    const prompt = document.getElementById('labPrompt').value.trim();
    const temperature = Number(document.getElementById('labTemp').value || 0.2);
    if (!prompt) return;
    const out = document.getElementById('labOutput');
    out.innerHTML = '<div class="blankslate">并行调用中...</div>';
    const modelIds = data.models.map(m => m.id);
    const r = await fetch('/api/lab/compare', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ modelIds, prompt, temperature }) });
    const d = await r.json();
    out.innerHTML = `<div class="grid-2">${d.results.map(x => `<div class="box"><div class="box-header"><h3>${esc(x.modelName || x.modelId)}</h3></div><div class="box-body"><div class="stat-meta">耗时 ${x.latencyMs}ms · Tokens ${x.inputTokens}/${x.outputTokens} · 费用 ¥${x.cost}</div><pre class="hit-snippet">${esc(x.ok ? x.output : '错误: ' + x.error)}</pre></div></div>`).join('')}</div>`;
    renderTraces(d.traces);
  });

  document.getElementById('labFailoverBtn').addEventListener('click', async () => {
    const prompt = document.getElementById('labPrompt').value.trim();
    const temperature = Number(document.getElementById('labTemp').value || 0.2);
    if (!prompt) return;
    const out = document.getElementById('labOutput');
    out.innerHTML = '<div class="blankslate">执行主备路由降级实验...</div>';
    const r = await fetch('/api/lab/route', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ primary: 'mock-reasoning', fallback: 'mock-fast', prompt, temperature, simulatePrimaryFailure: true }) });
    const d = await r.json();
    out.innerHTML = `<div class="answer-box"><strong>路由状态：${esc(d.status)}</strong>（主模型 <code>mock-reasoning</code> 模拟超时 → 自动降级至 <code>${esc(d.usedModel)}</code>）

${esc(d.final?.output || '')}</div>`;
    renderTraces(d.traces);
  });
}

async function renderLibrary() {
  const el = document.getElementById('view-library');
  const res = await fetch('/api/assets/catalog');
  const data = await res.json();
  const card = (item) => `
    <div class="box asset-card">
      <div class="box-header module-head">
        <a href="#" class="lesson-link" data-doc="${esc(item.file)}">${esc(item.name)}</a>
        <span class="Label Label--secondary">${esc(item.version)} · ${esc(item.status)}</span>
      </div>
      <div class="box-body">
        <div class="lesson-summary">${esc(item.notes || '')}</div>
        <div class="asset-file">${esc(item.id)} · ${esc(item.file)}</div>
      </div>
    </div>`;
  el.innerHTML = `
    <div class="grid-2">
      <div class="library-col">
        <h2 class="section-title">Prompt 资产</h2>
        ${data.prompts.map(card).join('')}
        <div class="box">
          <div class="box-header"><h3>版本对照</h3></div>
          <div class="box-body">
            <div class="inline-fields">
              <select id="diffLeft" class="form-control">${data.prompts.map(p => `<option value="${esc(p.id)}">${esc(p.id)}</option>`).join('')}</select>
              <select id="diffRight" class="form-control">${data.prompts.map(p => `<option value="${esc(p.id)}" ${p.id === 'decision-v2' ? 'selected' : ''}>${esc(p.id)}</option>`).join('')}</select>
              <button class="btn btn-primary" id="diffBtn" type="button">对比两版 Prompt</button>
            </div>
            <div id="diffOut"><p class="muted">默认对比 decision-v1 与 decision-v2，只比较文本差异，不调用模型。</p></div>
          </div>
        </div>
      </div>
      <div class="library-col">
        <h2 class="section-title">Skills / SOP</h2>
        ${data.skills.map(card).join('')}
      </div>
    </div>`;
  document.getElementById('diffBtn').addEventListener('click', async () => {
    const left = document.getElementById('diffLeft').value;
    const right = document.getElementById('diffRight').value;
    const box = document.getElementById('diffOut');
    const r = await fetch('/api/assets/diff', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ left, right }) });
    const d = await r.json();
    if (!r.ok) { box.innerHTML = `<div class="flash flash-attention">${esc(d.error || '对比失败')}</div>`; return; }
    box.innerHTML = `<p class="lesson-summary">新增 ${d.diff.added} 行 · 删除 ${d.diff.removed} 行 · 相同 ${d.diff.same} 行</p><pre class="diff-view">${d.diff.rows.map(row => `<span class="diff-line diff-${esc(row.type)}">${row.type === 'added' ? '+' : row.type === 'removed' ? '-' : ' '} ${esc(row.text)}</span>`).join('')}</pre>`;
  });
}

async function renderScore() {
  const el = document.getElementById('view-score');
  const res = await fetch('/api/eval/golden');
  const data = await res.json();
  const demo = data.demo;
  el.innerHTML = `
    <div class="box mb-16">
      <div class="box-header"><h3>会议决议黄金集评测</h3></div>
      <div class="box-body">
        <p class="muted m-0">${esc(demo.note)} 分母始终是全部 8 条样本；格式错误、拒答和缺字段都算失败。</p>
        <div class="grid-4">
          <div class="card"><div class="stat-label">A 完全正确</div><div class="stat-value">${demo.left.exact}/8</div></div>
          <div class="card"><div class="stat-label">B 完全正确</div><div class="stat-value">${demo.right.exact}/8</div></div>
          <div class="card"><div class="stat-label">B 误确认</div><div class="stat-value">${demo.right.falseConfirm}</div></div>
          <div class="card"><div class="stat-label">退化样本</div><div class="stat-value">${demo.regressed.join(', ') || '无'}</div></div>
        </div>
      </div>
    </div>
    <div class="box">
      <div class="box-header"><h3>逐条对照</h3></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>期望</th><th>A</th><th>B</th></tr></thead>
          <tbody>
            ${demo.rows.map(r => `<tr>
              <td>${esc(r.id)}</td>
              <td><code>${esc(JSON.stringify(r.expected))}</code></td>
              <td>${exactLabel(r.leftExact)} <code>${esc(JSON.stringify(r.left))}</code></td>
              <td>${exactLabel(r.rightExact)} <code>${esc(JSON.stringify(r.right))}</code></td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
      <div class="box-footer">改善：${esc(demo.improved.join(', '))} · 退化：${esc(demo.regressed.join(', '))}</div>
    </div>`;
}

async function renderAgent() {
  const el = document.getElementById('view-agent');
  el.innerHTML = `
    <div class="box">
      <div class="box-header"><h3>产品经理助手 · 可检查任务流</h3></div>
      <div class="box-body">
        <p class="muted m-0">离线执行：分类 → 检索证据 → 选择 Prompt/Skill → 必要时跑黄金集评分。不改仓库，不自动调用外部模型。无证据或需要判断时停止并交给人。</p>
        <div class="search-box">
          <input id="agentGoal" class="form-control" type="search" value="对比会议决议 Prompt 并检查黄金集回归" />
          <button class="btn btn-primary" id="agentRunBtn" type="button">运行任务</button>
        </div>
        <div id="agentOut"></div>
      </div>
    </div>`;
  document.getElementById('agentRunBtn').addEventListener('click', async () => {
    const goal = document.getElementById('agentGoal').value.trim();
    const box = document.getElementById('agentOut');
    const res = await fetch('/api/agent/run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ goal }) });
    const data = await res.json();
    if (!res.ok) { box.innerHTML = `<div class="flash flash-attention">${esc(data.reason || data.error || '请求失败')}</div>`; return; }
    box.innerHTML = `
      <div class="answer-box"><strong>状态：${esc(data.status)}</strong> · 意图：${esc(data.intent || '-')} · 停止条件：${esc(data.stop || data.reason || '-')}
${esc(data.recommendation || '')}</div>
      <div class="box mb-16">
        <div class="box-header"><h3>执行轨迹</h3></div>
        <div class="table-wrap">
          <table><thead><tr><th>#</th><th>动作</th><th>状态</th><th>细节</th></tr></thead>
          <tbody>${(data.steps || []).map(s => `<tr><td>${s.n}</td><td>${esc(s.action)}</td><td>${esc(s.status)}</td><td><code>${esc(JSON.stringify(s.detail))}</code></td></tr>`).join('')}</tbody></table>
        </div>
      </div>
      ${(data.evidence || []).map((h, i) => `<div class="box hit-card"><div class="hit-meta" data-doc="${esc(h.file)}"><span>[${i + 1}] ${esc(h.file)}:${h.line || ''}</span><span>阅读原文</span></div>${h.text ? `<pre class="hit-snippet">${esc(h.text)}</pre>` : ''}</div>`).join('')}`;
  });
}

async function renderAccept() {
  const el = document.getElementById('view-accept');
  const res = await fetch('/api/health');
  const data = await res.json();
  el.innerHTML = `
    <div class="summary-strip">
      <div class="summary-item"><div class="stat-label">版本</div><div class="stat-value">${esc(data.version || '-')}</div></div>
      <div class="summary-item"><div class="stat-label">健康状态</div><div class="stat-value">${data.ok ? 'OK' : 'DOWN'}</div></div>
      <div class="summary-item"><div class="stat-label">可检索文档</div><div class="stat-value">${data.docsCount ?? '-'}</div></div>
      <div class="summary-item"><div class="stat-label">课程</div><div class="stat-value">${data.lessons ?? '-'}</div></div>
    </div>
    <div class="box">
      <div class="box-header"><h3>已接入能力</h3></div>
      <div class="box-body">
        <div class="cap-list">${(data.capabilities || []).map(c => `<span class="Label Label--accent">${esc(c)}</span>`).join('')}</div>
        <p class="lesson-summary">完整验收请在仓库根目录运行 <code>node tools/accept.mjs</code>。说明见 <a href="#" data-doc="docs/accept.md">docs/accept.md</a>。</p>
        <p class="lesson-summary">未完成：真实模型质量、多租户生产隔离、GitHub 发布。</p>
      </div>
    </div>`;
}

async function init() {
  const res = await fetch('/api/overview');
  state.overview = await res.json();
  document.getElementById('versionBadge').textContent = state.overview.version;
  const pill = document.getElementById('llmModePill');
  if (state.overview.llmConfigured) { pill.textContent = '已配置模型问答'; pill.classList.add('online'); }
  updateProgressUI();
  renderDashboard();
  renderCourse();
  renderSearch();
  renderEval();
  renderLab();
  renderLibrary();
  renderScore();
  renderAgent();
  renderAccept();
  renderAssets();
}

document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => setView(btn.dataset.view, btn.dataset.title || btn.textContent));
});

document.getElementById('navToggle').addEventListener('click', () => {
  const sidebar = document.getElementById('sidebar');
  const open = sidebar.classList.toggle('open');
  document.getElementById('navToggle').setAttribute('aria-expanded', String(open));
});

document.getElementById('quickSearchInput').addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.value.trim()) {
    const btn = document.querySelector('.nav-btn[data-view="search"]');
    setView('search', btn?.dataset.title || '知识检索与问答');
    renderSearch(e.target.value.trim());
  }
});

document.getElementById('readerBackBtn').addEventListener('click', () => {
  const target = state.previousView || 'dashboard';
  const btn = document.querySelector(`.nav-btn[data-view="${target}"]`);
  setView(target, btn ? (btn.dataset.title || btn.textContent) : '工作台');
});

document.getElementById('readerCopyBtn').addEventListener('click', async () => {
  if (!state.currentDoc) return;
  await navigator.clipboard.writeText(state.currentDoc.content);
  const btn = document.getElementById('readerCopyBtn');
  btn.textContent = '已复制';
  setTimeout(() => { btn.textContent = '复制 Markdown 原文'; }, 1200);
});

document.body.addEventListener('click', async e => {
  const docEl = e.target.closest('[data-doc]');
  if (docEl) { e.preventDefault(); return openDoc(docEl.dataset.doc); }
});

document.body.addEventListener('change', async e => {
  const id = e.target.dataset.toggle;
  if (!id) return;
  const res = await fetch('/api/course/toggle', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id }),
  });
  if (!res.ok) return;
  const updated = await res.json();
  for (const m of state.overview.course.modules) {
    const lesson = m.lessons.find(l => l.id === id);
    if (lesson) lesson.done = updated.done;
  }
  state.overview.course.done = state.overview.course.modules.flatMap(m => m.lessons).filter(l => l.done).length;
  updateProgressUI();
  renderDashboard();
  const row = e.target.closest('.lesson-row');
  if (row) row.classList.toggle('is-done', updated.done);
});

init();
