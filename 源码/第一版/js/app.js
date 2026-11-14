// =====================================================
// AI海报工坊 - 主逻辑（首次运行版）
// 功能：输入要点 -> 校验 -> 生成文案与画面描述 -> 示例图库出图 -> 存历史
// =====================================================

// ---------- 1. 三种模板：各有字段与画面风格 ----------
const TEMPLATES = {
  "招新": {
    subTitle: (slogan) => slogan || "欢迎加入，一起发光",
    desc: (d) => `【${d.theme}】开始招新啦！${d.timeText}${d.placeText}期待你的加入，零基础也友好。`,
    style: "活力橙色背景，年轻人合影剪影，漂浮的星星与彩带元素，构图居中大标题",
  },
  "讲座": {
    subTitle: (slogan) => slogan || "与学者面对面",
    desc: (d) => `主题：${d.theme}。${d.timeText}${d.placeText}欢迎全校师生参加，请提前入场。`,
    style: "沉静深蓝色背景，讲台与光束元素，简洁学术风，标题左对齐",
  },
  "比赛": {
    subTitle: (slogan) => slogan || "等你来战",
    desc: (d) => `${d.theme}火热报名中！${d.timeText}${d.placeText}奖项丰厚，速来挑战。`,
    style: "热血红色渐变背景，奖杯与闪电元素，倾斜动感构图，大字号冲击力标题",
  },
};

// ---------- 2. 示例图库（无生图渠道时按模板匹配，并注明） ----------
const GALLERY = {
  "招新": { file: "gallery/招新.svg", note: "示例图库匹配（非AI实时生成）" },
  "讲座": { file: "gallery/讲座.svg", note: "示例图库匹配（非AI实时生成）" },
  "比赛": { file: "gallery/比赛.svg", note: "示例图库匹配（非AI实时生成）" },
};

// ---------- 3. 工具函数 ----------
const $ = (id) => document.getElementById(id);

function getInputs() {
  return {
    theme: $("theme").value.trim(),
    time: $("time").value.trim(),
    place: $("place").value.trim(),
    slogan: $("slogan").value.trim(),
    tpl: $("tpl").value,
  };
}

// 校验：主题必填、长度不能超过30字（失败路径）
function validate({ theme }) {
  if (!theme) return { ok: false, msg: "失败：活动主题不能为空，请填写后重试。" };
  if (theme.length > 30) return { ok: false, msg: "失败：主题超过30个字，请精简后重试。" };
  return { ok: true };
}

// ---------- 4. 生成 ----------
function generate() {
  $("error").textContent = "";
  $("warn").textContent = "";

  const input = getInputs();
  const check = validate(input);
  if (!check.ok) {                      // 失败路径：直接报错，不生成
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

  const result = {
    time: new Date().toLocaleString("zh-CN"),   // 生成时间
    input,                                       // 保存输入
    mainTitle: input.theme,                      // 主标题
    subTitle: tpl.subTitle(input.slogan),        // 副标题
    desc: tpl.desc(data),                        // 说明文字
    imageDesc: `${tpl.style}；画面主体文字为「${input.theme}」。`, // 画面描述
    image: GALLERY[input.tpl],                   // 示例图库匹配结果
  };

  renderResult(result);
  saveHistory(result);
}

// ---------- 5. 渲染结果（可编辑） ----------
function renderResult(r) {
  $("result").innerHTML = `
    <h3>主标题（可编辑）</h3>
    <textarea id="editMain" rows="1">${r.mainTitle}</textarea>
    <h3>副标题（可编辑）</h3>
    <textarea id="editSub" rows="1">${r.subTitle}</textarea>
    <h3>说明文字（可编辑）</h3>
    <textarea id="editDesc" rows="3">${r.desc}</textarea>
    <h3>画面描述</h3>
    <div class="copy-text">${r.imageDesc}</div>
    <h3>配图</h3>
    <img src="${r.image.file}" alt="海报配图">
    <p class="note">注明：${r.image.note}</p>
  `;
}

// ---------- 6. 历史记录（localStorage，重启后仍在） ----------
const HISTORY_KEY = "poster_history";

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
      <summary>#${list.length - i} ${r.time} ｜ ${r.input.tpl} ｜ ${r.input.theme}</summary>
      <div class="detail-body">
        <p><b>输入：</b>主题「${r.input.theme}」 时间「${r.input.time || "未填"}」 地点「${r.input.place || "未填"}」 标语「${r.input.slogan || "未填"}」</p>
        <p><b>主标题：</b>${r.mainTitle}</p>
        <p><b>副标题：</b>${r.subTitle}</p>
        <p><b>说明文字：</b>${r.desc}</p>
        <p><b>画面描述：</b>${r.imageDesc}</p>
        <p><b>配图：</b>${r.image.file}（${r.image.note}）</p>
      </div>
    </details>
  `).join("");
}

// ---------- 7. 启动 ----------
$("btn").addEventListener("click", generate);
renderHistory();   // 打开页面时加载历史
