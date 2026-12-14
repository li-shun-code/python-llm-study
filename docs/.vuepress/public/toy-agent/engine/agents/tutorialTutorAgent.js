import { Agent } from '../agent.js';
import * as Message from '../llm/message.js';

/**
 * 教程对话导师 Agent
 * 将左侧导航选中的教程资料（ARTICLES + SCENARIOS + 代码片段）注入为上下文，
 * 支持真实/本地模型（苏格拉底式对话带学）与零 Key 内置本地导师引擎两种模式。
 */

function stripHtmlText(html) {
    if (!html) return '';
    if (typeof DOMParser !== 'undefined') {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
    }
    return String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function parseArticleData(stepId) {
    const scenarios = (typeof window !== 'undefined' && window.SCENARIOS) ? window.SCENARIOS : [];
    const articles = (typeof window !== 'undefined' && window.ARTICLES) ? window.ARTICLES : {};
    const meta = scenarios.find((s) => s.id === stepId) || scenarios[0] || {
        id: stepId,
        num: '00',
        group: '总览',
        title: stepId,
        subtitle: '',
    };
    const article = articles[stepId] || articles.home || {
        title: meta.title,
        lede: meta.subtitle || '',
        chapters: [],
        html: '',
    };

    const sections = [];
    const callouts = [];
    const codeBlocks = [];
    const tables = [];

    if (typeof DOMParser !== 'undefined' && article.html) {
        const doc = new DOMParser().parseFromString(article.html, 'text/html');
        let currentSection = { heading: '核心概述', paragraphs: [], bullets: [], codes: [] };

        const flushSection = () => {
            if (currentSection.paragraphs.length || currentSection.bullets.length || currentSection.codes.length) {
                sections.push(currentSection);
            }
        };

        Array.from(doc.body.children).forEach((el) => {
            const tag = el.tagName.toLowerCase();
            if (tag === 'h2' || tag === 'h3') {
                flushSection();
                currentSection = {
                    heading: (el.textContent || '').trim(),
                    paragraphs: [],
                    bullets: [],
                    codes: [],
                };
            } else if (tag === 'p') {
                const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
                if (text) currentSection.paragraphs.push(text);
            } else if (tag === 'ul' || tag === 'ol') {
                const items = Array.from(el.querySelectorAll('li'))
                    .map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim())
                    .filter(Boolean);
                currentSection.bullets.push(...items);
            } else if (tag === 'pre') {
                const codeEl = el.querySelector('code');
                const lang = (codeEl && codeEl.dataset && codeEl.dataset.lang) || 'java';
                const code = (el.textContent || '').trim();
                if (code) {
                    const entry = { heading: currentSection.heading, lang, code };
                    currentSection.codes.push(entry);
                    codeBlocks.push(entry);
                }
            } else if (tag === 'div' && el.classList.contains('callout')) {
                const titleEl = el.querySelector('.co-title');
                const title = titleEl ? (titleEl.textContent || '').trim() : '要点提示';
                const clone = el.cloneNode(true);
                const cTitle = clone.querySelector('.co-title');
                if (cTitle) cTitle.remove();
                const text = (clone.textContent || '').replace(/\s+/g, ' ').trim();
                const kind = el.classList.contains('warn')
                    ? 'warn'
                    : el.classList.contains('tip')
                        ? 'tip'
                        : 'core';
                if (text) callouts.push({ kind, title, text, heading: currentSection.heading });
            } else if (tag === 'table') {
                const rows = Array.from(el.querySelectorAll('tr')).map((tr) =>
                    Array.from(tr.querySelectorAll('th, td'))
                        .map((cell) => (cell.textContent || '').replace(/\s+/g, ' ').trim())
                ).filter((r) => r.length > 0);
                if (rows.length) {
                    tables.push({ heading: currentSection.heading, rows });
                }
            } else if (tag === 'div' && el.classList.contains('flow')) {
                const flowText = Array.from(el.querySelectorAll('.fnode'))
                    .map((n) => (n.textContent || '').trim())
                    .filter(Boolean)
                    .join(' → ');
                if (flowText) currentSection.paragraphs.push('流程：' + flowText);
            }
        });
        flushSection();
    }

    // 生成供大模型阅读的精炼结构化资料（控制在 7000 字符以内，兼顾本地小模型上下文窗口）
    const mdLines = [
        `# [${meta.num}] ${article.title}`,
        article.lede ? `> ${article.lede}` : '',
        article.chapters && article.chapters.length ? `对应章节：${article.chapters.join(' / ')}` : '',
    ].filter(Boolean);

    sections.forEach((sec) => {
        mdLines.push(`\n## ${sec.heading}`);
        sec.paragraphs.forEach((p) => mdLines.push(p));
        sec.bullets.forEach((b) => mdLines.push(`- ${b}`));
        sec.codes.forEach((c) => {
            mdLines.push('```' + c.lang + '\n' + c.code + '\n```');
        });
    });

    if (callouts.length) {
        mdLines.push('\n## 重点提示与考点');
        callouts.forEach((c) => mdLines.push(`- **${c.title}**：${c.text}`));
    }

    if (tables.length) {
        mdLines.push('\n## 关键对比表');
        tables.forEach((t) => {
            mdLines.push(`（${t.heading}）`);
            t.rows.forEach((r) => mdLines.push('| ' + r.join(' | ') + ' |'));
        });
    }

    let fullMaterial = mdLines.join('\n');
    if (fullMaterial.length > 7200) {
        fullMaterial = fullMaterial.slice(0, 7200) + '\n...（资料较长已截取核心部分）';
    }

    const catalogSummary = scenarios
        .filter((s) => s.id !== 'home')
        .map((s) => `${s.num} ${s.title}（${s.group}）：${s.subtitle}`)
        .join('\n');

    return {
        meta,
        article,
        sections,
        callouts,
        codeBlocks,
        tables,
        fullMaterial,
        catalogSummary,
        scenarios,
        articles,
    };
}

function searchAllTutorials(query, currentStepId) {
    const scenarios = (typeof window !== 'undefined' && window.SCENARIOS) ? window.SCENARIOS : [];
    const articles = (typeof window !== 'undefined' && window.ARTICLES) ? window.ARTICLES : {};
    const q = String(query || '').toLowerCase().trim();
    if (!q) return [];

    const tokens = q
        .replace(/[？?！!，,。.\s/\\()（）【】「」：:]+/g, ' ')
        .split(' ')
        .filter((t) => t.length >= 2);
    const bigrams = [];
    const compact = q.replace(/\s+/g, '');
    for (let i = 0; i < compact.length - 1; i++) {
        bigrams.push(compact.slice(i, i + 2));
    }

    const hits = [];
    scenarios.forEach((s) => {
        const art = articles[s.id];
        if (!art) return;
        const plain = `${s.num} ${s.title} ${s.subtitle} ${art.title} ${art.lede} ${stripHtmlText(art.html)}`.toLowerCase();
        let score = 0;
        tokens.forEach((t) => {
            if (plain.includes(t)) score += 6;
            if ((s.title + ' ' + s.subtitle).toLowerCase().includes(t)) score += 8;
        });
        bigrams.forEach((bg) => {
            if (plain.includes(bg)) score += 1;
        });
        if (s.id === currentStepId) score += 3;
        if (score > 4) {
            hits.push({ scenario: s, article: art, score });
        }
    });

    return hits.sort((a, b) => b.score - a.score).slice(0, 3);
}

export class TutorialTutorAgent extends Agent {
    constructor(model, stepId, isRealModel = false) {
        super();
        this.model = model;
        this.stepId = stepId || 'home';
        this.isRealModel = Boolean(isRealModel);
        this.history = [];
        this.pendingQuiz = null;
        this.lessonStep = 0;
        this.lastTrace = [];
    }

    name() {
        const data = parseArticleData(this.stepId);
        return `对话学教程 · ${data.meta.num} ${data.meta.title}`;
    }

    clearTrace() {
        this.lastTrace = [];
    }

    record(type, label, detail) {
        this.lastTrace.push({ type, label, detail });
    }

    trace() {
        return [...this.lastTrace];
    }

    reset() {
        super.reset();
        this.history = [];
        this.pendingQuiz = null;
        this.lessonStep = 0;
        this.lastTrace = [];
    }

    buildSystemPrompt(data) {
        const isHome = this.stepId === 'home';
        const scopeDesc = isHome
            ? '用户当前停留在「00 ToyAgent 总览」，你可以结合全部 26 关课程目录为他规划路线、对比概念或解答任意一关的疑问。'
            : `用户当前在左侧选中了第 ${data.meta.num} 课「${data.meta.title}」（分组：${data.meta.group}）。请以【当前左侧教程资料】作为核心教材来教他。`;

        return [
            '你是「ToyAgent 对话式 AI 导师」，核心目标不是一次性倒出整篇文档，而是**通过清晰、有互动感的对话，让用户真正学会左侧选中的教程资料**。',
            '',
            '## 教学原则',
            '1. **严格基于资料**：优先依据下面提供的【当前左侧教程资料】中的原理、代码、表格与考点讲解；如果用户问到其他关卡，可结合【26 关课程目录】做关联引导。',
            '2. **化繁为简，先直觉后代码**：先用 1~2 句大白话或生活类比讲清「为什么需要它 / 解决什么痛点」，再拆解核心骨架与关键代码。',
            '3. **对话推进（苏格拉底式带学）**：',
            '   - 每次回答保持精炼、有层次（善用列表、加粗、短代码块）。',
            '   - 如果用户刚说「带我学」「讲讲这一课」，先讲最核心的 1~2 个点，并在末尾给出 1 个小思考题或 2 个下一步方向（如「继续逐行看代码」/「直接出题测一下」），引导用户通过多轮对话学会。',
            '   - 如果用户回答了你出的思考题或自测题，先肯定做对的部分，再指出偏差并补齐关键原理。',
            '4. **中文回答**：始终使用简体中文，语气像一位靠谱的技术同路人，不浮夸、不编造资料中不存在的事实。',
            '',
            `## 当前位置\n${scopeDesc}`,
            '',
            '## 【当前左侧教程资料】',
            data.fullMaterial,
            '',
            '## 【左侧 26 关课程目录索引】',
            data.catalogSummary,
        ].join('\n');
    }

    async chat(input) {
        this.clearTrace();
        const data = parseArticleData(this.stepId);
        const userText = String(input || '').trim();

        this.record(
            'retrieve',
            `载入左侧教程资料 · ${data.meta.num} ${data.meta.title}`,
            `已提取 ${data.sections.length} 个小节、${data.codeBlocks.length} 段核心代码、${data.callouts.length} 条考点提示（共 ${data.fullMaterial.length} 字）`
        );

        if (this.isRealModel) {
            const sysPrompt = this.buildSystemPrompt(data);
            const recentHistory = this.history.slice(-10);
            const messages = [
                Message.system(sysPrompt),
                ...recentHistory,
                Message.user(userText),
            ];
            this.record(
                'prompt',
                '组装对话导师上下文',
                `System 资料注入 + 历史记忆 ${recentHistory.length} 条 → 调用真实模型`
            );
            const answer = await this.model.chat(messages);
            this.history.push(Message.user(userText), Message.assistant(answer));
            if (this.history.length > 16) {
                this.history = this.history.slice(-16);
            }
            this.record('final', '导师回复完成', `已围绕《${data.meta.title}》生成对话讲解`);
            return answer;
        }

        // 零 Key 内置本地导师引擎：直接解析左侧教程资料进行交互式教学
        this.record(
            'thought',
            '本地对话导师分析意图',
            '未配置真实模型，已启用内置资料精讲引擎（支持带学 / 代码拆解 / 考点 / 出题自测 / 跨课检索）'
        );
        const answer = this.replyWithLocalTutor(userText, data);
        this.history.push(Message.user(userText), Message.assistant(answer));
        if (this.history.length > 16) {
            this.history = this.history.slice(-16);
        }
        this.record('final', '本地导师回复完成', `已基于《${data.meta.title}》资料生成教学内容`);
        return answer;
    }

    replyWithLocalTutor(q, data) {
        const lower = q.toLowerCase();

        // 1. 如果上一轮刚出过自测题，且用户正在作答（非指令类）
        const isCommand = /(带我|一步步|继续|下一节|代码|源码|实现|原理|大白话|易错|面试|考点|总结|笔记|出.*题|考考我|路线|规划|对比|区别)/.test(q);
        if (this.pendingQuiz && !isCommand) {
            const quiz = this.pendingQuiz;
            this.pendingQuiz = null;
            return (
                `👍 很棒，你已经开始用自己的话把知识复述出来了！对照 **《${data.meta.num} ${data.meta.title}》** 的核心参考要点核对一下：\n\n` +
                quiz.answers.map((a, i) => `**第 ${i + 1} 题参考要点**：${a}`).join('\n\n') +
                `\n\n---\n想继续深入吗？你可以直接输入：\n- **「逐行讲懂核心代码」** 看它是怎么落地的\n- **「总结这节的面试考点」** 巩固记忆\n- 或点左上角 **⚙** 接入真实/本地模型，让我逐字点评你的答案！`
            );
        }

        // 2. 总览页路线规划 / 概览
        if (this.stepId === 'home' && /(路线|规划|从哪|怎么学|入门|开始)/.test(q)) {
            return (
                `## 🗺 26 关渐进式学习路线\n\n` +
                `整个课程围绕一句话展开：**智能体 = 大模型（大脑）+ 工具（手脚）+ 记忆（延续）+ 循环（节拍）+ 工程化（兜底）**。\n\n` +
                `1. **第 1 阶段 · 基础内核（01–04）**：从 17 行 \`ChatAgent\` 起步，掌握系统提示词、ReAct 循环与 Function Calling。\n` +
                `2. **第 2 阶段 · 记忆与知识（05–08）**：多轮记忆压缩、意图路由、RAG 检索增强与 LLM-Wiki 知识编译。\n` +
                `3. **第 3 阶段 · 工具进化（09–11）**：MCP 标准化协议、Skills 能力包与工具注册表。\n` +
                `4. **第 4 阶段 · 协作与运行时（12–18）**：多智能体、子代理 spawn/fork、A2A 协作、守卫保险丝与 LangGraph 状态机。\n` +
                `5. **第 5 阶段 · 安全与扩展（19–26）**：人工介入、审批门禁、沙箱四层防御、事件溯源、插件与 Hooks。\n\n` +
                `👉 建议现在点击左侧 **「01 对话智能体」**，然后点 **「🎓 带我一步步学会这一课」** 开始第一关！`
            );
        }

        // 3. 出题自测
        if (/(出.*题|考考我|自测|测验|检验)/.test(q)) {
            const q1Topic = data.sections[0]?.heading || data.meta.title;
            const q2Topic = data.sections[1]?.heading || (data.callouts[0]?.title || '工程落地要点');
            const a1 = data.sections[0]?.paragraphs[0] || data.article.lede;
            const a2 = data.callouts[0]?.text || data.sections[1]?.paragraphs[0] || data.sections[1]?.bullets[0] || data.article.lede;

            this.pendingQuiz = {
                answers: [a1, a2],
            };

            return (
                `## 📝 《${data.meta.num} ${data.meta.title}》随堂自测（2 题）\n\n` +
                `**问题 1（理解定位）**：结合「${q1Topic}」，用你自己的话解释：**${data.meta.title}** 解决了什么核心问题？它最关键的机制是什么？\n\n` +
                `**问题 2（深入细节）**：围绕「${q2Topic}」，如果在生产环境里落地这一能力，你觉得最容易踩的坑或最关键的设计点是什么？\n\n` +
                `💬 直接把你的想法发给我，我会立刻给你核对参考要点！`
            );
        }

        // 4. 代码拆解
        if (/(代码|源码|怎么写|实现|逐行)/.test(q)) {
            if (data.codeBlocks.length > 0) {
                const topCodes = data.codeBlocks.slice(0, 2);
                const blocksMd = topCodes.map((c, idx) =>
                    `### ${idx + 1}. ${c.heading}\n\`\`\`${c.lang}\n${c.code}\n\`\`\``
                ).join('\n\n');
                const tip = data.callouts[0] ? `\n\n> **${data.callouts[0].title}**：${data.callouts[0].text}` : '';
                return (
                    `## 💻 《${data.meta.num} ${data.meta.title}》核心代码拆解\n\n` +
                    `这一课最关键的骨架代码在这里（右侧文章支持 **Java / Python / TS / Go / JS** 五语言切换）：\n\n` +
                    blocksMd +
                    tip +
                    `\n\n🤔 **思考一下**：如果把这段代码里的核心组件替换成真实生产服务，你觉得哪一行最需要加异常处理或配置化？也可以点 **「📝 出 2 道题考考我」** 检验一下！`
                );
            }
        }

        // 5. 面试考点 / 易错点 / 大白话原理
        if (/(面试|考点|易错|误区|坑|大白话|原理|为什么)/.test(q)) {
            const lines = [`## 💡 《${data.meta.num} ${data.meta.title}》核心原理与考点\n`];
            lines.push(`**一句话定位**：${data.article.lede}\n`);
            if (data.callouts.length) {
                lines.push('### 重点提炼');
                data.callouts.forEach((c) => {
                    lines.push(`- **${c.title}**：${c.text}`);
                });
            }
            if (data.tables.length) {
                const t = data.tables[0];
                lines.push(`\n### 关键对比（${t.heading}）`);
                t.rows.slice(0, 5).forEach((row, idx) => {
                    if (idx === 0) lines.push(`- **表头**：${row.join(' ｜ ')}`);
                    else lines.push(`- ${row.join(' ｜ ')}`);
                });
            }
            if (!data.callouts.length && data.sections.length) {
                data.sections.slice(0, 2).forEach((s) => {
                    lines.push(`\n### ${s.heading}`);
                    if (s.paragraphs[0]) lines.push(s.paragraphs[0]);
                    s.bullets.slice(0, 3).forEach((b) => lines.push(`- ${b}`));
                });
            }
            lines.push('\n👉 理解了核心逻辑后，可以回复 **「逐行讲懂核心代码」** 或 **「出 2 道题考考我」**，也可以切到顶部 **「🧪 场景实操」** 亲自跑一遍！');
            return lines.join('\n');
        }

        // 6. 总结 / 笔记 / 复盘
        if (/(总结|笔记|脉络|复盘|提炼|概括)/.test(q)) {
            const idx = data.scenarios.findIndex((s) => s.id === this.stepId);
            const next = idx >= 0 && idx + 1 < data.scenarios.length ? data.scenarios[idx + 1] : null;
            const outline = data.sections.map((s, i) => `${i + 1}. **${s.heading}**：${s.paragraphs[0] || s.bullets[0] || '核心概念与实现'}`).join('\n');
            return (
                `## 📋 《${data.meta.num} ${data.meta.title}》学习笔记\n\n` +
                `- **核心主旨**：${data.article.lede}\n` +
                (data.article.chapters.length ? `- **对应教程章节**：${data.article.chapters.join('、')}\n` : '') +
                `\n### 知识脉络\n${outline}\n` +
                (data.callouts[0] ? `\n> **${data.callouts[0].title}**：${data.callouts[0].text}\n` : '') +
                (next ? `\n🚀 **下一步建议**：在左侧继续进入 **${next.num} ${next.title}**（${next.subtitle}）。` : '')
            );
        }

        // 7. 一步步带学 / 继续下一节
        if (/(带我|一步步|学会|讲讲|继续|下一小节|下一步|入门)/.test(q)) {
            if (data.sections.length === 0) {
                return `**${data.article.title}**\n\n${data.article.lede}\n\n你可以直接向我提问任何概念，或点左侧选择一个具体关卡开始带学。`;
            }
            const stepIdx = this.lessonStep % data.sections.length;
            const sec = data.sections[stepIdx];
            this.lessonStep = stepIdx + 1;
            const hasMore = this.lessonStep < data.sections.length;

            const parts = [
                `## 🎓 第 ${stepIdx + 1}/${data.sections.length} 步：${sec.heading}`,
            ];
            if (stepIdx === 0 && data.article.lede) {
                parts.push(`> **本课核心定位**：${data.article.lede}`);
            }
            sec.paragraphs.slice(0, 2).forEach((p) => parts.push(p));
            if (sec.bullets.length) {
                parts.push(sec.bullets.slice(0, 4).map((b) => `- ${b}`).join('\n'));
            }
            if (sec.codes.length) {
                const c = sec.codes[0];
                parts.push('```' + c.lang + '\n' + c.code + '\n```');
            }
            parts.push(
                hasMore
                    ? `\n👉 这一步听懂了吗？回复 **「继续」** 进入下一步「${data.sections[this.lessonStep].heading}」，或者直接针对上面内容追问我！`
                    : `\n🎉 这一课的核心小节已经全部过完一遍！回复 **「出 2 道题考考我」** 检验掌握度，或切换到顶部 **「🧪 场景实操」** 动手运行看看。`
            );
            return parts.join('\n\n');
        }

        // 8. 跨课 / 当前课关键词自由检索
        const hits = searchAllTutorials(q, this.stepId);
        if (hits.length > 0) {
            const top = hits[0];
            const topParsed = parseArticleData(top.scenario.id);
            const matchedSec = topParsed.sections.find((s) => {
                const hay = (s.heading + ' ' + s.paragraphs.join(' ') + ' ' + s.bullets.join(' ')).toLowerCase();
                return lower.split(/\s+/).some((w) => w.length >= 2 && hay.includes(w));
            }) || topParsed.sections[0];

            const others = hits.slice(1).map((h) => `**${h.scenario.num} ${h.scenario.title}**`).join('、');
            return (
                `在左侧教程资料中为你定位到最相关的内容：**${top.scenario.num} ${top.scenario.title}**\n\n` +
                `> ${top.article.lede}\n\n` +
                (matchedSec ? `### ${matchedSec.heading}\n${matchedSec.paragraphs[0] || ''}\n` + (matchedSec.bullets.length ? matchedSec.bullets.slice(0, 3).map((b) => `- ${b}`).join('\n') : '') : '') +
                (others ? `\n\n📚 相关延伸关卡：${others}` : '') +
                `\n\n💡 如需更自由的深度对话与追问，可点左上角 **⚙** 接入你的本地或云端大模型。`
            );
        }

        // 9. 兜底引导
        return (
            `当前正在学习 **${data.meta.num} ${data.meta.title}**（${data.article.lede}）。\n\n` +
            `你可以这样和我对话学习这份资料：\n` +
            `- 回复 **「带我一步步学会这一课」**（我会分步拆解并引导思考）\n` +
            `- 回复 **「逐行讲懂核心代码」** 或 **「总结面试考点」**\n` +
            `- 回复 **「出 2 道题考考我」** 做随堂自测\n` +
            `- 配置左上角 **⚙ 模型** 后，还支持基于本课全部资料的任意自由深度问答！`
        );
    }
}
