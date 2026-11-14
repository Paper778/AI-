// =====================================================
// AI海报工坊 - 主逻辑（完整版）
// 功能：输入要点 -> 校验 -> 生成文案与画面描述
//       -> 程序化示例图库出图（可换风格/画幅）-> 导出 PNG -> 存历史
// 说明：配图为本地实时绘制的 SVG，属「临时假实现」，页面已注明非 AI 生成
// =====================================================

// ---------- 1. 三种模板：各有文案句式与画面主体元素 ----------
const TEMPLATES = {
  "招新": {
    subTitle: (slogan) => slogan || "欢迎加入，一起发光",
    desc: (d) => `【${d.theme}】开始招新啦！${d.timeText}${d.placeText}期待你的加入，零基础也友好。`,
    motif: "sparkles",   // 画面主体：星星与光点
  },
  "讲座": {
    subTitle: (slogan) => slogan || "与学者面对面",
    desc: (d) => `主题：${d.theme}。${d.timeText}${d.placeText}欢迎全校师生参加，请提前入场。`,
    motif: "beam",       // 画面主体：讲台光束
  },
  "比赛": {
    subTitle: (slogan) => slogan || "等你来战",
    desc: (d) => `${d.theme}火热报名中！${d.timeText}${d.placeText}奖项丰厚，速来挑战。`,
    motif: "trophy",     // 画面主体：奖杯与闪电
  },
};

// ---------- 2. 六种艺术风格：配色 + 装饰图层 + 画面描述 ----------
// deco(w,h,accent,motifSvg) 返回海报背景装饰 SVG 片段
const STYLES = {
  bass: {
    name: "极简几何（索尔·巴斯）",
    bg: "#f2c14e", ink: "#1d1d1b", title: "#1d1d1b", sub: "#5c4a00",
    styleDesc: "极简几何风格（索尔·巴斯）：大面积平涂色块、圆形与三角构图，限定黄黑红三色，丝网印刷质感",
    deco: (w, h, a) => `
      <circle cx="${w * 0.82}" cy="${h * 0.18}" r="${Math.min(w, h) * 0.16}" fill="${a}"/>
      <polygon points="${w * 0.08},${h * 0.9} ${w * 0.24},${h * 0.72} ${w * 0.4},${h * 0.9}" fill="#1d1d1b"/>
      <rect x="${w * 0.08}" y="${h * 0.93}" width="${w * 0.84}" height="${Math.max(4, h * 0.012)}" fill="#1d1d1b"/>`,
  },
  moss: {
    name: "负空间双关（Olly Moss）",
    bg: "#14213d", ink: "#14213d", title: "#f1faee", sub: "#8d99ae",
    styleDesc: "负空间双关风格（Olly Moss）：深色底上一个大圆为视觉核心，极简留白，双色调",
    deco: (w, h, a) => `
      <circle cx="${w / 2}" cy="${h * 0.42}" r="${Math.min(w, h) * 0.3}" fill="${a}" opacity="0.92"/>
      <circle cx="${w / 2}" cy="${h * 0.42}" r="${Math.min(w, h) * 0.22}" fill="#14213d" opacity="0.55"/>`,
  },
  eng: {
    name: "几何未来（Kilian Eng）",
    bg: "#0d1b2a", ink: "#0d1b2a", title: "#e0fbfc", sub: "#7ec8e3",
    styleDesc: "几何未来风格（Kilian Eng）：深蓝夜色底，层叠几何山形与网格线，霓虹蓝紫点缀",
    deco: (w, h, a) => `
      <polygon points="0,${h * 0.62} ${w * 0.3},${h * 0.42} ${w * 0.55},${h * 0.66} 0,${h * 0.85}" fill="#1b3a5c"/>
      <polygon points="${w * 0.35},${h * 0.7} ${w * 0.68},${h * 0.44} ${w},${h * 0.72} ${w},${h * 0.9} ${w * 0.35},${h * 0.9}" fill="#23486e"/>
      <line x1="0" y1="${h * 0.9}" x2="${w}" y2="${h * 0.9}" stroke="#3a86ff" stroke-width="2"/>
      <line x1="${w * 0.5}" y1="${h * 0.9}" x2="${w * 0.5}" y2="${h}" stroke="#3a86ff" stroke-width="2"/>
      <circle cx="${w * 0.78}" cy="${h * 0.2}" r="${Math.min(w, h) * 0.09}" fill="#8338ec" opacity="0.85"/>`,
  },
  mucha: {
    name: "新艺术（穆夏）",
    bg: "#e9d8b8", ink: "#3d3325", title: "#5b3a1e", sub: "#8a6d3b",
    styleDesc: "新艺术风格（穆夏）：米色底、拱形描金画框与藤蔓曲线，古典海报排版",
    deco: (w, h, a) => `
      <path d="M ${w * 0.08} ${h * 0.96} L ${w * 0.08} ${h * 0.38} Q ${w / 2} ${-h * 0.02} ${w * 0.92} ${h * 0.38} L ${w * 0.92} ${h * 0.96}"
            fill="none" stroke="#a9762c" stroke-width="${Math.max(5, Math.min(w, h) * 0.012)}"/>
      <circle cx="${w * 0.08}" cy="${h * 0.38}" r="${Math.min(w, h) * 0.035}" fill="#a9762c"/>
      <circle cx="${w * 0.92}" cy="${h * 0.38}" r="${Math.min(w, h) * 0.035}" fill="#a9762c"/>
      <circle cx="${w / 2}" cy="${h * 0.14}" r="${Math.min(w, h) * 0.05}" fill="none" stroke="#a9762c" stroke-width="3"/>`,
  },
  watercolor: {
    name: "文艺水彩",
    bg: "#faf7f0", ink: "#faf7f0", title: "#3f5566", sub: "#7a8fa0",
    styleDesc: "文艺水彩风格：浅色纸面底，半透明色块晕染，柔和文艺，衬线字体",
    serif: true,
    deco: (w, h) => `
      <ellipse cx="${w * 0.25}" cy="${h * 0.3}" rx="${w * 0.22}" ry="${h * 0.14}" fill="#a8dadc" opacity="0.4"/>
      <ellipse cx="${w * 0.72}" cy="${h * 0.24}" rx="${w * 0.2}" ry="${h * 0.12}" fill="#ffb4a2" opacity="0.35"/>
      <ellipse cx="${w * 0.5}" cy="${h * 0.78}" rx="${w * 0.3}" ry="${h * 0.1}" fill="#bde0fe" opacity="0.3"/>`,
  },
  guochao: {
    name: "国潮",
    bg: "#b32b20", ink: "#b32b20", title: "#ffe08a", sub: "#ffd6c2",
    styleDesc: "国潮风格：中国红底、描金双线边框与祥云纹样，金红撞色，传统现代融合",
    deco: (w, h) => `
      <rect x="${w * 0.035}" y="${h * 0.035}" width="${w * 0.93}" height="${h * 0.93}"
            fill="none" stroke="#d4a017" stroke-width="${Math.max(3, Math.min(w, h) * 0.008)}"/>
      <rect x="${w * 0.055}" y="${h * 0.055}" width="${w * 0.89}" height="${h * 0.89}"
            fill="none" stroke="#d4a017" stroke-width="${Math.max(2, Math.min(w, h) * 0.004)}"/>
      <path d="M ${w * 0.12} ${h * 0.2} q ${w * 0.04} ${-h * 0.05} ${w * 0.08} 0 q ${w * 0.04} ${h * 0.05} ${w * 0.08} 0"
            fill="none" stroke="#d4a017" stroke-width="4"/>
      <path d="M ${w * 0.66} ${h * 0.86} q ${w * 0.04} ${-h * 0.05} ${w * 0.08} 0 q ${w * 0.04} ${h * 0.05} ${w * 0.08} 0"
            fill="none" stroke="#d4a017" stroke-width="4"/>`,
  },
};

// ---------- 3. 五种画幅 ----------
const RATIOS = {
  "9x16": { name: "9:16 竖版海报", w: 450, h: 800 },
  "3x4":  { name: "3:4 小红书配图", w: 600, h: 800 },
  "1x1":  { name: "1:1 方形", w: 700, h: 700 },
  "16x9": { name: "16:9 文章配图", w: 800, h: 450 },
  "21x9": { name: "21:9 公众号封面", w: 840, h: 360 },
};

// ---------- 4. 画面主体元素（按模板） ----------
function motifSvg(motif, w, h, color) {
  const m = Math.min(w, h);
  if (motif === "sparkles") {
    return `
      <path d="M ${w * 0.16} ${h * 0.2} l ${m * 0.02} ${m * 0.05} ${m * 0.05} ${m * 0.02} -${m * 0.05} ${m * 0.02} -${m * 0.02} ${m * 0.05} -${m * 0.02} -${m * 0.05} -${m * 0.05} -${m * 0.02} ${m * 0.05} -${m * 0.02} z" fill="${color}"/>
      <circle cx="${w * 0.86}" cy="${h * 0.7}" r="${m * 0.012}" fill="${color}"/>
      <circle cx="${w * 0.14}" cy="${h * 0.62}" r="${m * 0.009}" fill="${color}"/>
      <circle cx="${w * 0.9}" cy="${h * 0.32}" r="${m * 0.008}" fill="${color}"/>`;
  }
  if (motif === "beam") {
    return `
      <polygon points="${w * 0.5},${h * 0.08} ${w * 0.34},${h * 0.55} ${w * 0.66},${h * 0.55}" fill="${color}" opacity="0.35"/>
      <rect x="${w * 0.3}" y="${h * 0.72}" width="${w * 0.4}" height="${m * 0.018}" fill="${color}"/>
      <rect x="${w * 0.44}" y="${h * 0.75}" width="${w * 0.12}" height="${m * 0.03}" fill="${color}"/>`;
  }
  // trophy：闪电 + 奖杯
  return `
    <path d="M ${w * 0.14} ${h * 0.16} l ${m * 0.045} ${m * 0.1} -${m * 0.03} 0 ${m * 0.05} ${m * 0.09} -${m * 0.09} -${m * 0.1} ${m * 0.035} 0 z" fill="#ffd166"/>
    <g transform="translate(${w * 0.85},${h * 0.14})">
      <rect x="${-m * 0.03}" y="0" width="${m * 0.06}" height="${m * 0.05}" rx="${m * 0.008}" fill="#ffd166"/>
      <path d="M ${-m * 0.022} 0 a ${m * 0.022} ${m * 0.022} 0 0 1 ${m * 0.044} 0 z" fill="#ffd166"/>
      <rect x="${-m * 0.007}" y="${m * 0.05}" width="${m * 0.014}" height="${m * 0.025}" fill="#ffd166"/>
      <rect x="${-m * 0.024}" y="${m * 0.075}" width="${m * 0.048}" height="${m * 0.01}" rx="${m * 0.004}" fill="#ffd166"/>
    </g>`;
}

// ---------- 5. 程序化示例图库：按 模板+风格+画幅 实时绘制海报 SVG ----------
function xmlEsc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// inline=true 时用于页面内嵌展示（响应式宽度）；false 时用于导出 PNG（固定像素尺寸）
function buildPosterSVG(plan, inline) {
  const R = RATIOS[plan.ratio], st = STYLES[plan.style], tpl = TEMPLATES[plan.tpl];
  const w = R.w, h = R.h, m = Math.min(w, h);
  // 主题文字自适应：字越长字号越小
  const len = plan.mainTitle.length;
  const t1 = m * 0.115 * Math.min(1, 9 / Math.max(1, len));
  const t2 = m * 0.042;
  const font = st.serif ? `Georgia, 'Times New Roman', serif` : `sans-serif`;
  const rootSize = inline
    ? `width="100%" style="max-width:${w}px;height:auto;display:block;margin:0 auto"`
    : `width="${w}" height="${h}"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" ${rootSize}>
  <rect width="${w}" height="${h}" fill="${st.bg}"/>
  ${st.deco(w, h, st.name.startsWith("负空间") ? "#fca311" : "#d0342c")}
  ${motifSvg(tpl.motif, w, h, st.serif ? "#e07a5f" : st.title)}
  <text x="${w / 2}" y="${h * 0.47}" font-size="${t1}" font-family="${font}" font-weight="bold"
        fill="${st.title}" text-anchor="middle">${xmlEsc(plan.mainTitle)}</text>
  <text x="${w / 2}" y="${h * 0.47 + t1 * 1.1}" font-size="${t2}" font-family="${font}"
        fill="${st.sub}" text-anchor="middle">${xmlEsc(plan.subTitle)}</text>
  <text x="${w / 2}" y="${h * 0.955}" font-size="${m * 0.024}" font-family="sans-serif"
        fill="${st.sub}" text-anchor="middle">示例图库匹配（非AI实时生成） · ${st.name} · ${R.name}</text>
</svg>`;
}

// ---------- 6. 工具函数与校验 ----------
const $ = (id) => document.getElementById(id);

function getInputs() {
  return {
    theme: $("theme").value.trim(),
    time: $("time").value.trim(),
    place: $("place").value.trim(),
    slogan: $("slogan").value.trim(),
    tpl: $("tpl").value,
    style: $("style").value,
    ratio: $("ratio").value,
  };
}

// 校验：主题必填、长度不能超过30字（失败路径）
function validate({ theme }) {
  if (!theme) return { ok: false, msg: "失败：活动主题不能为空，请填写后重试。" };
  if (theme.length > 30) return { ok: false, msg: "失败：主题超过30个字，请精简后重试。" };
  return { ok: true };
}

// ---------- 7. 生成 ----------
let currentPlan = null;   // 当前展示的方案（换风格/画幅/导出都用它）

function generate() {
  $("error").textContent = "";
  $("warn").textContent = "";

  const input = getInputs();
  const check = validate(input);
  if (!check.ok) {                       // 失败路径：直接报错，不生成
    $("error").textContent = check.msg;
    return;
  }

  // 要点缺失时：明确提示，不替你编（时间/地点留待补充）
  const missing = [];
  if (!input.time) missing.push("时间");
  if (!input.place) missing.push("地点");
  if (missing.length > 0) {
    $("warn").textContent = `提示：未提供${missing.join("、")}，结果中已标注「待定」，请自行补充，本工具不会替你编造。`;
  }

  const tpl = TEMPLATES[input.tpl];
  const data = {
    theme: input.theme,
    timeText: input.time ? `时间：${input.time}。` : "时间：待定（请补充）。",
    placeText: input.place ? `地点：${input.place}。` : "地点：待定（请补充）。",
  };

  currentPlan = {
    time: new Date().toLocaleString("zh-CN"),
    input,
    mainTitle: input.theme,
    subTitle: tpl.subTitle(input.slogan),
    desc: tpl.desc(data),
    imageDesc: `${STYLES[input.style].styleDesc}；画面主体文字为「${input.theme}」。`,
    style: input.style,
    ratio: input.ratio,
    tpl: input.tpl,
  };

  renderResult(currentPlan);
  saveHistory(currentPlan);
}

// ---------- 8. 渲染结果（可编辑 + 换风格 + 导出） ----------
function renderResult(p) {
  const chips = Object.keys(STYLES).map(k =>
    `<button class="style-chip ${k === p.style ? "active" : ""}" data-style="${k}">${STYLES[k].name}</button>`
  ).join("");
  const ratioOpts = Object.keys(RATIOS).map(k =>
    `<option value="${k}" ${k === p.ratio ? "selected" : ""}>${RATIOS[k].name}</option>`
  ).join("");

  $("result").innerHTML = `
    <h3>主标题（可编辑）</h3>
    <textarea id="editMain" rows="1">${xmlEsc(p.mainTitle)}</textarea>
    <h3>副标题（可编辑）</h3>
    <textarea id="editSub" rows="1">${xmlEsc(p.subTitle)}</textarea>
    <h3>说明文字（可编辑）</h3>
    <textarea id="editDesc" rows="3">${xmlEsc(p.desc)}</textarea>
    <h3>画面描述</h3>
    <div class="copy-text">${xmlEsc(p.imageDesc)}</div>
    <h3>一键换风格（同一文案即时切换）</h3>
    <div class="style-bar">${chips}</div>
    <h3>画幅</h3>
    <select id="ratioSwitch">${ratioOpts}</select>
    <h3>配图（程序化示例图库实时绘制）</h3>
    <div id="posterBox"></div>
    <p class="note">注明：示例图库匹配（非AI实时生成） · ${STYLES[p.style].name} · ${RATIOS[p.ratio].name}</p>
    <button id="btnExport">导出 PNG（按当前画幅）</button>
  `;

  drawPoster(p);

  // 绑定结果区控件
  document.querySelectorAll(".style-chip").forEach(btn =>
    btn.addEventListener("click", () => switchStyle(btn.dataset.style)));
  $("ratioSwitch").addEventListener("change", (e) => switchRatio(e.target.value));
  $("btnExport").addEventListener("click", exportPNG);
  ["editMain", "editSub", "editDesc"].forEach(id =>
    $(id).addEventListener("input", (e) => {
      // 编辑框 -> 方案字段映射：editMain=主标题 editSub=副标题 editDesc=说明文字
      const map = { editMain: "mainTitle", editSub: "subTitle", editDesc: "desc" };
      currentPlan[map[id]] = e.target.value;
    }));
}

function drawPoster(p) {
  $("posterBox").innerHTML = buildPosterSVG(p, true);
}

// 一键换风格：同一文案方案即时切换
function switchStyle(styleId) {
  if (!currentPlan) return;
  currentPlan.style = styleId;
  currentPlan.imageDesc = `${STYLES[styleId].styleDesc}；画面主体文字为「${currentPlan.mainTitle}」。`;
  renderResult(currentPlan);
}

// 换画幅：同一文案方案即时切换
function switchRatio(ratioId) {
  if (!currentPlan) return;
  currentPlan.ratio = ratioId;
  renderResult(currentPlan);
}

// ---------- 9. 导出 PNG（SVG -> Canvas -> 下载） ----------
function exportPNG() {
  if (!currentPlan) return;
  const R = RATIOS[currentPlan.ratio];
  const scale = 2;   // 2 倍尺寸导出，更清晰
  const svgStr = buildPosterSVG(currentPlan);
  const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = R.w * scale;
    canvas.height = R.h * scale;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    canvas.toBlob((pngBlob) => {
      const a = document.createElement("a");
      const safe = (currentPlan.mainTitle || "海报").replace(/[\\/:*?"<>|]/g, "_");
      a.href = URL.createObjectURL(pngBlob);
      a.download = `${safe}_${STYLES[currentPlan.style].name}_${R.name}.png`;
      a.click();
      URL.revokeObjectURL(a.href);
    }, "image/png");
  };
  img.src = url;
}

// ---------- 10. 历史回看（localStorage，重启后仍在） ----------
const HISTORY_KEY = "poster_history_v2";

function saveHistory(r) {
  const list = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
  list.unshift(r);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 50)));
  renderHistory();
}

function renderHistory() {
  const list = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
  if (list.length === 0) { $("historyList").innerHTML = '<p class="placeholder">暂无记录</p>'; return; }
  $("historyList").innerHTML = list.map((r, i) => `
    <details>
      <summary>#${list.length - i} ${r.time} ｜ ${r.input.tpl} ｜ ${xmlEsc(r.input.theme)}</summary>
      <div class="detail-body">
        <div class="thumb">${buildPosterSVG(r, true)}</div>
        <div class="detail-text">
          <p><b>输入：</b>主题「${xmlEsc(r.input.theme)}」 时间「${r.input.time || "未填"}」 地点「${r.input.place || "未填"}」 标语「${r.input.slogan || "未填"}」</p>
          <p><b>主标题：</b>${xmlEsc(r.mainTitle)}</p>
          <p><b>副标题：</b>${xmlEsc(r.subTitle)}</p>
          <p><b>说明文字：</b>${xmlEsc(r.desc)}</p>
          <p><b>画面描述：</b>${xmlEsc(r.imageDesc)}</p>
          <p><b>画幅：</b>${RATIOS[r.ratio].name}　<b>风格：</b>${STYLES[r.style].name}</p>
          <div class="actions">
            <button class="small-btn" data-load="${i}">载入查看</button>
            <button class="small-btn danger" data-del="${i}">删除</button>
          </div>
        </div>
      </div>
    </details>
  `).join("");

  document.querySelectorAll("[data-load]").forEach(btn =>
    btn.addEventListener("click", () => {
      const r = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]")[btn.dataset.load];
      currentPlan = { ...r };
      renderResult(currentPlan);
      switchTab("workshop");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }));
  document.querySelectorAll("[data-del]").forEach(btn =>
    btn.addEventListener("click", () => {
      const list = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      list.splice(btn.dataset.del, 1);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
      renderHistory();
    }));
}

$("clearHistory").addEventListener("click", () => {
  if (confirm("确定清空全部历史记录吗？此操作不可恢复。")) {
    localStorage.removeItem(HISTORY_KEY);
    renderHistory();
  }
});

// ---------- 11. 测试对照表（≥8 条，可一键载入） ----------
const TEST_CASES = [
  { n: 1, tpl: "招新", theme: "摄影社秋季招新", time: "10月15日 18:30", place: "学生活动中心301", slogan: "用镜头记录青春",
    copy: "主标题=主题；说明文字含时间与地点；副标题=标语", img: "招新图库匹配" },
  { n: 2, tpl: "招新", theme: "摄影社秋季招新", time: "", place: "", slogan: "",
    copy: "黄色提示；说明文字含「时间：待定」「地点：待定」；副标题用默认语", img: "招新图库匹配" },
  { n: 3, tpl: "讲座", theme: "人工智能与未来学习", time: "11月2日 14:00", place: "图书馆报告厅", slogan: "",
    copy: "说明文字含「欢迎全校师生参加」；副标题用默认语「与学者面对面」", img: "讲座图库匹配" },
  { n: 4, tpl: "比赛", theme: "校园编程挑战赛", time: "11月20日 9:00", place: "实验楼402", slogan: "",
    copy: "说明文字含「火热报名中」「奖项丰厚」", img: "比赛图库匹配" },
  { n: 5, tpl: "招新", theme: "", time: "", place: "", slogan: "",
    copy: "红色报错「活动主题不能为空」，不生成", img: "无配图" },
  { n: 6, tpl: "招新", theme: "摄影社秋季招新暨优秀社员作品展及新生见面交流会及讲座（超长）", time: "", place: "", slogan: "",
    copy: "红色报错「主题超过30个字」，不生成", img: "无配图" },
  { n: 7, tpl: "招新", theme: "摄影社秋季招新", time: "", place: "", slogan: "用镜头记录青春",
    copy: "副标题=所填标语；缺时间地点仍黄色提示并标待定", img: "招新图库匹配" },
  { n: 8, tpl: "讲座", theme: "人工智能与未来学习", time: "11月2日 14:00", place: "", slogan: "",
    copy: "黄色提示缺地点；时间正常写入说明文字", img: "讲座图库匹配" },
  { n: 9, tpl: "比赛", theme: "校园编程挑战赛", time: "", place: "实验楼402", slogan: "",
    copy: "黄色提示缺时间；地点正常写入说明文字", img: "比赛图库匹配" },
];

function renderTestTable() {
  $("testTable").innerHTML = `
    <thead><tr><th>编号</th><th>输入要点</th><th>文案覆盖预期</th><th>图匹配预期</th><th>操作</th></tr></thead>
    <tbody>${TEST_CASES.map((c, i) => `
      <tr>
        <td>${c.n}</td>
        <td>模板：${c.tpl}<br>主题：${c.theme ? xmlEsc(c.theme) : "（空）"}<br>时间：${c.time || "（空）"}　地点：${c.place || "（空）"}<br>标语：${c.slogan || "（空）"}</td>
        <td>${c.copy}</td>
        <td>${c.img}</td>
        <td><button data-case="${i}">载入</button></td>
      </tr>`).join("")}</tbody>`;

  document.querySelectorAll("[data-case]").forEach(btn =>
    btn.addEventListener("click", () => {
      const c = TEST_CASES[btn.dataset.case];
      $("theme").value = c.theme; $("time").value = c.time;
      $("place").value = c.place; $("slogan").value = c.slogan;
      $("tpl").value = c.tpl;
      switchTab("workshop");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }));
}

// ---------- 12. 标签页切换 ----------
function switchTab(name) {
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t.dataset.tab === name));
  document.querySelectorAll(".tab-page").forEach(p => p.classList.toggle("active", p.id === "tab-" + name));
}
document.querySelectorAll(".tab").forEach(t =>
  t.addEventListener("click", () => switchTab(t.dataset.tab)));

// ---------- 13. 启动 ----------
$("btn").addEventListener("click", generate);
renderHistory();      // 打开页面时加载历史
renderTestTable();    // 渲染测试对照表
