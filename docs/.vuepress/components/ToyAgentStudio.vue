<template>
  <div :class="['studio-root', isDark ? 'theme-dark' : 'theme-light']">
    <!-- 顶部应用栏 -->
    <header class="st-header">
      <div class="st-head-left">
        <a :href="resolveLink('/')" class="st-back-btn" title="返回主站" @click.prevent="navigateTo('/')">←<span class="hide-xs"> 返回主站</span></a>
        <div class="st-brand">
          <span class="st-logo hide-xs">🧪</span>
          <strong class="hide-md">ToyAgent 场景实验室</strong>
          <span class="st-step-pill">Step {{ currentScene.num }}<span class="hide-xs"> / {{ totalScenes }}</span></span>
          <span class="st-mobile-scene-title">{{ currentScene.title }}</span>
        </div>
      </div>

      <div class="st-head-right">
        <span class="st-sec-pill hide-sm" title="请求仅在浏览器端执行，密钥绝不经过任何第三方中转">
          🔒 纯前端 JS · 零中转
        </span>

        <button
          type="button"
          class="st-icon-btn hide-md"
          :title="showLeft ? '收起左侧目录' : '展开左侧目录'"
          @click="showLeft = !showLeft"
        >
          {{ showLeft ? "◧ 目录" : "◧ 展开目录" }}
        </button>

        <button
          type="button"
          class="st-icon-btn hide-md"
          :title="showRight ? '收起右侧教程' : '展开右侧教程'"
          @click="showRight = !showRight"
        >
          {{ showRight ? "◨ 教程" : "◨ 展开教程" }}
        </button>

        <button
          type="button"
          :class="['st-cfg-btn', { connected: hasRealConfig && runMode === 'real' }]"
          title="独立模型配置"
          @click="showConfigModal = true"
        >
          ⚙️<span class="hide-xs"> {{ hasRealConfig ? `模型: ${modelCfg.model}` : "独立模型配置" }}</span>
        </button>

        <button
          type="button"
          class="st-icon-btn"
          title="导出或导入全站个人配置与学习进度"
          @click="showBackupModal = true"
        >
          💾<span class="hide-xs"> 备份/导入</span>
        </button>

        <button
          type="button"
          class="st-theme-btn"
          :title="isDark ? '切换为纯净白色主题' : '切换为暗色护眼主题'"
          @click="toggleTheme"
        >
          {{ isDark ? "☀️" : "🌙" }}<span class="hide-xs"> {{ isDark ? "浅色" : "暗色" }}</span>
        </button>
      </div>
    </header>

    <!-- 移动端独立分段导航栏（避免挤占顶部栏） -->
    <div class="st-mobile-bar">
      <button type="button" :class="{ active: mobilePane === 'nav' }" @click="mobilePane = 'nav'">📚 目录</button>
      <button type="button" :class="{ active: mobilePane === 'play' }" @click="mobilePane = 'play'">💬 对话</button>
      <button type="button" :class="{ active: mobilePane === 'doc' }" @click="mobilePane = 'doc'">📖 教程</button>
    </div>

    <!-- 主体三栏工作台：左侧目录 / 中间对话框 / 右侧本关教程 -->
    <div class="st-workspace">
      <!-- 左栏：20 关目录 -->
      <aside v-show="showLeft || mobilePane === 'nav'" :class="['st-left', { 'mobile-show': mobilePane === 'nav' }]">
        <nav class="st-nav-scroll">
          <div v-for="group in groupedScenes" :key="group.arc" class="st-arc-group">
            <div class="st-arc-title">{{ group.arc }}</div>
            <button
              v-for="sc in group.items"
              :key="sc.id"
              type="button"
              :class="['st-step-item', { active: sc.id === currentScene.id }]"
              @click="selectScene(sc.id)"
            >
              <span class="st-step-num">{{ sc.num }}</span>
              <div class="st-step-meta">
                <div class="st-step-name">{{ sc.title }}</div>
                <div class="st-step-cls">{{ sc.className }}</div>
              </div>
              <span :class="['st-prio-dot', sc.priority.startsWith('A') ? 'a' : 'b']">
                {{ sc.priority.startsWith("A") ? "必" : "进" }}
              </span>
            </button>
          </div>
        </nav>

        <div class="st-left-foot">
          <a
            :href="resolveLink('/capstone/live-demo.html')"
            class="st-capstone-link"
            @click.prevent="navigateTo('/capstone/live-demo.html')"
          >
            🚀 进入终章：企业级智能客服 →
          </a>
        </div>
      </aside>

      <!-- 中栏：真实对话交互区 -->
      <main :class="['st-center', { 'mobile-show': mobilePane === 'play' }]">
        <!-- 顶部控制区（移动端默认折叠为一行快捷条，把空间留给对话） -->
        <div class="st-stage-head">
          <!-- 移动端专属单行快捷条 -->
          <div class="st-mobile-strip">
            <button
              v-if="currentExtra"
              type="button"
              :class="['st-mob-ab', guardEnabled ? 'on' : 'off']"
              :disabled="isRunning"
              @click="guardEnabled = !guardEnabled"
            >
              {{ guardEnabled ? "🛡️ 机制开启" : "🚨 翻车对照" }}
            </button>
            <span v-if="memoryBadgeText" class="st-mem-badge">{{ memoryBadgeText }}</span>
            <div class="st-mob-strip-right">
              <button
                type="button"
                :class="['st-mini-btn', { active: showMobilePanel }]"
                @click="showMobilePanel = !showMobilePanel"
              >
                🎛️ 选项 {{ showMobilePanel ? "▴" : "▾" }}
              </button>
              <button
                v-if="runRecords.length > 0"
                type="button"
                class="st-mini-btn"
                :disabled="isRunning"
                title="清空对话"
                @click="runRecords = []"
              >
                🗑️
              </button>
            </div>
          </div>

          <!-- 桌面常显 / 移动端可折叠的完整控制面板 -->
          <div :class="['st-stage-collapsible', { 'mobile-open': showMobilePanel }]">
            <div class="st-stage-title-row">
              <div>
                <h1 class="st-stage-h1">
                  <span class="st-num-badge">Step {{ currentScene.num }}</span>
                  {{ currentScene.title }}
                  <code class="st-cls-chip">{{ currentScene.className }}</code>
                </h1>
                <p class="st-stage-sub">{{ currentScene.subtitle }}</p>
              </div>

              <div class="st-mode-pills">
                <button
                  type="button"
                  :class="['st-mode-pill', { active: runMode === 'mock' }]"
                  @click="runMode = 'mock'"
                >
                  🎭 JS 沙盒
                </button>
                <button
                  type="button"
                  :class="['st-mode-pill', { active: runMode === 'real' }]"
                  @click="switchToRealMode"
                >
                  ⚡ 直连真模型
                </button>
              </div>
            </div>

            <!-- A/B 机制开关 + 调参/清空 -->
            <div v-if="currentExtra" class="st-control-strip">
              <div class="st-ab-switch">
                <button
                  type="button"
                  :class="['st-ab-btn off', { active: !guardEnabled }]"
                  :disabled="isRunning"
                  @click="guardEnabled = false"
                >
                  🚨 {{ currentExtra.abLabels.off }}
                </button>
                <button
                  type="button"
                  :class="['st-ab-btn on', { active: guardEnabled }]"
                  :disabled="isRunning"
                  @click="guardEnabled = true"
                >
                  🛡️ {{ currentExtra.abLabels.on }}
                </button>
              </div>

              <div class="st-control-right">
                <span v-if="memoryBadgeText" class="st-mem-badge hide-md">{{ memoryBadgeText }}</span>
                <button
                  v-if="isStatefulScene"
                  type="button"
                  class="st-mini-btn"
                  :disabled="isRunning"
                  title="清空当前记忆或用户画像重新开始实验"
                  @click="resetSessionMemory"
                >
                  🔄 重置记忆
                </button>
                <button
                  v-if="currentExtra.knobs.length"
                  type="button"
                  :class="['st-mini-btn', { active: showKnobs }]"
                  @click="showKnobs = !showKnobs"
                >
                  🎛️ 参数调节 {{ showKnobs ? "▴" : "▾" }}
                </button>
                <button
                  type="button"
                  class="st-mini-btn hide-md"
                  :disabled="runRecords.length === 0 || isRunning"
                  @click="runRecords = []"
                >
                  🗑️ 清空对话
                </button>
              </div>
            </div>

            <!-- 可折叠参数调节抽屉 -->
            <div v-if="showKnobs && currentExtra && currentExtra.knobs.length" class="st-knobs-drawer">
              <div class="st-knobs-grid">
                <div v-for="knob in currentExtra.knobs" :key="knob.key" class="st-knob-card">
                  <div class="st-knob-top">
                    <label :for="'st-knob-' + knob.key">{{ knob.label }}</label>
                    <span v-if="knob.type === 'range'" class="st-knob-val">
                      {{ knobValues[knob.key] }}{{ knob.unit ? ` ${knob.unit}` : "" }}
                    </span>
                  </div>
                  <input
                    v-if="knob.type === 'range'"
                    :id="'st-knob-' + knob.key"
                    v-model.number="knobValues[knob.key]"
                    type="range"
                    :min="knob.min"
                    :max="knob.max"
                    :step="knob.step"
                    class="st-range"
                    :disabled="isRunning"
                  />
                  <select
                    v-else-if="knob.type === 'select'"
                    :id="'st-knob-' + knob.key"
                    v-model="knobValues[knob.key]"
                    class="st-select"
                    :disabled="isRunning"
                  >
                    <option v-for="opt in knob.options" :key="opt.value" :value="opt.value">
                      {{ opt.label }}
                    </option>
                  </select>
                  <input
                    v-else
                    :id="'st-knob-' + knob.key"
                    v-model="knobValues[knob.key]"
                    type="text"
                    class="st-text-input"
                    :disabled="isRunning"
                  />
                  <div v-if="knob.tip" class="st-knob-tip">{{ knob.tip }}</div>
                </div>
              </div>
              <div class="st-knobs-foot">
                <span class="st-knob-note">修改参数后直接发送消息即可在对话中对比差异</span>
                <button type="button" class="st-link-btn" @click="resetKnobs">↺ 恢复默认</button>
              </div>
            </div>

            <!-- 精简执行流程图 -->
            <div class="st-pipeline">
              <div class="st-pipe-head">
                <span class="st-pipe-status">
                  {{ activeStepHint || "⚡ 执行流程图（发送消息后逐节点演示）" }}
                </span>
                <div class="st-speed-pills">
                  <button
                    v-for="sp in SPEEDS"
                    :key="sp.key"
                    type="button"
                    :class="['st-speed-btn', { active: speedKey === sp.key }]"
                    @click="speedKey = sp.key"
                  >
                    {{ sp.label }}
                  </button>
                </div>
              </div>
              <div class="st-pipe-nodes">
                <template v-for="(step, idx) in currentScene.flowSteps" :key="step">
                  <div
                    :class="[
                      'st-pipe-node',
                      {
                        active: activeFlowIdx === idx,
                        passed: activeFlowIdx > idx && lastRunGuard,
                        broken: activeFlowIdx >= idx && !lastRunGuard && (isRunning || runRecords.length > 0),
                      },
                    ]"
                  >
                    <span class="st-node-idx">{{ idx + 1 }}</span>
                    <span>{{ step }}</span>
                  </div>
                  <span v-if="idx < currentScene.flowSteps.length - 1" class="st-pipe-arrow">→</span>
                </template>
              </div>
            </div>
          </div>
        </div>

        <!-- 中间真实聊天流（执行轨迹默认收缩） -->
        <div ref="feedEl" class="st-feed">
          <div class="st-chat-wrap">
            <div v-if="runRecords.length === 0" class="st-empty-stage">
              <div class="st-empty-icon">💬</div>
              <div class="st-empty-title">Step {{ currentScene.num }} · {{ currentScene.title }}</div>
              <div class="st-empty-desc">
                {{ currentExtra ? (guardEnabled ? currentExtra.abLabels.onDesc : currentExtra.abLabels.offDesc) : currentScene.addedCapability }}
              </div>
              <div class="st-empty-actions">
                <button
                  v-for="(p, pi) in currentScene.samplePrompts"
                  :key="pi"
                  type="button"
                  class="st-sample-card"
                  @click="runWithPrompt(p)"
                >
                  <span class="st-sample-tag">示例 {{ pi + 1 }}</span>
                  <span>{{ p }}</span>
                </button>
              </div>
            </div>

            <div v-for="(rec, recIdx) in runRecords" :key="rec.id" class="st-turn">
              <!-- 用户消息 -->
              <div class="st-msg-row user">
                <div class="st-user-bubble">{{ rec.prompt }}</div>
              </div>

              <!-- 助手消息（顶部折叠轨迹 + 正文气泡） -->
              <div class="st-msg-row assistant">
                <div class="st-bot-avatar" :title="currentScene.className">🤖</div>
                <div class="st-bot-col">
                  <!-- 执行轨迹默认收缩 -->
                  <div class="st-trace-box">
                    <button
                      type="button"
                      class="st-trace-toggle"
                      @click="rec.traceOpen = !rec.traceOpen"
                    >
                      <span class="st-trace-arrow">{{ rec.traceOpen ? "▾" : "▸" }}</span>
                      <span class="st-trace-title">
                        {{
                          isRunning && recIdx === runRecords.length - 1 && !rec.answer
                            ? `正在执行（${rec.trace.length} 步）...`
                            : `执行轨迹（${rec.trace.length} 步 · ${rec.totalMs}ms）`
                        }}
                      </span>
                      <span :class="['st-run-badge', rec.guardEnabled ? 'ok' : 'warn']">
                        {{ rec.guardEnabled ? "机制开启" : "翻车对照" }}
                      </span>
                      <span class="st-run-mode">{{ rec.modeLabel }}</span>
                    </button>

                    <div v-if="rec.traceOpen" class="st-trace-panel">
                      <div v-for="(st, si) in rec.trace" :key="si" class="st-trace-row">
                        <span :class="['st-phase', 'p-' + st.phase]">{{ phaseName(st.phase) }}</span>
                        <div class="st-trace-body">
                          <div class="st-trace-top">
                            <strong>{{ st.label }}</strong>
                            <span>{{ st.ms }}ms</span>
                          </div>
                          <div class="st-trace-detail">{{ st.detail }}</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- 助手正文 -->
                  <div
                    class="st-ai-bubble"
                    v-html="rec.answer ? renderMarkdown(rec.answer) : '<span class=st-typing>正在思考并生成回复...</span>'"
                  ></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 底部真实对话框输入区 -->
        <div class="st-composer">
          <div class="st-composer-inner">
            <div class="st-prompt-bar">
              <span class="st-prompt-lbl">快捷提问：</span>
              <button
                v-for="(p, pi) in currentScene.samplePrompts"
                :key="pi"
                type="button"
                class="st-chip"
                :disabled="isRunning"
                @click="runWithPrompt(p)"
              >
                {{ p }}
              </button>
            </div>

            <div class="st-chat-box">
              <input
                v-model="promptInput"
                type="text"
                class="st-chat-input"
                :placeholder="`向 ${currentScene.className} 提问，按 Enter 发送...`"
                :disabled="isRunning"
                @keydown.enter="runCurrentScene"
              />
              <button
                type="button"
                class="st-send-btn"
                :disabled="isRunning || !promptInput.trim()"
                :title="isRunning ? '生成中...' : '发送消息'"
                @click="runCurrentScene"
              >
                {{ isRunning ? "···" : "↑" }}
              </button>
            </div>
          </div>
        </div>
      </main>

      <!-- 右栏：本关教程 / 核心源码 / 改 Bug 挑战 -->
      <aside v-show="showRight || mobilePane === 'doc'" :class="['st-right', { 'mobile-show': mobilePane === 'doc' }]">
        <div class="st-right-tabs">
          <button
            type="button"
            :class="['st-rtab', { active: rightTab === 'tutorial' }]"
            @click="rightTab = 'tutorial'"
          >
            📖 本关教程
          </button>
          <button
            type="button"
            :class="['st-rtab', { active: rightTab === 'code' }]"
            @click="rightTab = 'code'"
          >
            🐍 核心源码
          </button>
          <button
            v-if="currentExtra"
            type="button"
            :class="['st-rtab', { active: rightTab === 'challenge' }]"
            @click="rightTab = 'challenge'"
          >
            🧪 改 Bug 挑战
          </button>
        </div>

        <div class="st-right-body">
          <!-- 右栏 Tab 1：独立完整技术书式教程（精讲 / 八股 / 自测） -->
          <div v-if="rightTab === 'tutorial' && currentTutorial" class="st-book-pane">
            <div class="st-book-tabs">
              <button
                type="button"
                :class="['st-btab', { active: tutorialSubTab === 'article' }]"
                @click="tutorialSubTab = 'article'"
              >
                📖 精讲
              </button>
              <button
                type="button"
                :class="['st-btab', { active: tutorialSubTab === 'qa' }]"
                @click="tutorialSubTab = 'qa'"
              >
                📋 八股 <span class="st-btab-badge">{{ currentTutorial.interviewQAs.length }}</span>
              </button>
              <button
                type="button"
                :class="['st-btab', { active: tutorialSubTab === 'quiz' }]"
                @click="tutorialSubTab = 'quiz'"
              >
                📝 自测 <span class="st-btab-badge">{{ currentTutorial.quizzes.length }}</span>
              </button>
            </div>

            <!-- 子页 1：精讲正文 -->
            <div v-if="tutorialSubTab === 'article'" class="st-doc-flow">
              <div class="st-book-summary">
                <div class="st-book-summary-tag">Step {{ currentScene.num }} · 一句话定位</div>
                <p>{{ currentTutorial.summary }}</p>
              </div>

              <section class="st-doc-block">
                <h3>1. 真实痛点：为什么需要这一关</h3>
                <p>{{ currentTutorial.whyItMatters }}</p>
              </section>

              <section class="st-doc-block">
                <h3>2. 底层原理</h3>
                <p>{{ currentTutorial.principle }}</p>
              </section>

              <section class="st-doc-block">
                <h3>3. 执行链路拆解</h3>
                <ol class="st-flow-list">
                  <li v-for="(item, idx) in currentTutorial.flowBreakdown" :key="idx">
                    <strong>{{ item.step }}</strong>
                    <span>{{ item.detail }}</span>
                  </li>
                </ol>
              </section>

              <section class="st-doc-block">
                <h3>4. {{ currentTutorial.compareTitle }}</h3>
                <div class="st-compare-wrap">
                  <table class="st-compare-table">
                    <thead>
                      <tr>
                        <th v-for="(hd, hi) in currentTutorial.compareHeaders" :key="hi">{{ hd }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="(row, ri) in currentTutorial.compareRows" :key="ri">
                        <td><strong>{{ row.item }}</strong></td>
                        <td>{{ row.spec }}</td>
                        <td>{{ row.scene }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>

              <section class="st-doc-block">
                <h3>5. 关键代码拆解</h3>
                <div class="st-hl-list">
                  <div v-for="(hl, idx) in currentTutorial.codeHighlights" :key="idx" class="st-hl-card">
                    <pre class="st-hl-code"><code v-html="highlightCode(hl.code, 'python')"></code></pre>
                    <p>{{ hl.desc }}</p>
                  </div>
                </div>
              </section>

              <section class="st-doc-block">
                <h3>6. 生产避坑清单</h3>
                <ul class="st-doc-ul">
                  <li v-for="(pit, idx) in currentTutorial.pitfalls" :key="idx">{{ pit }}</li>
                </ul>
              </section>
            </div>

            <!-- 子页 2：面试高频八股 -->
            <div v-else-if="tutorialSubTab === 'qa'" class="st-qa-list">
              <div
                v-for="(qa, idx) in currentTutorial.interviewQAs"
                :key="idx"
                :class="['st-qa-card', { open: openQaIdx === idx }]"
              >
                <button
                  type="button"
                  class="st-qa-head"
                  @click="openQaIdx = openQaIdx === idx ? null : idx"
                >
                  <span class="st-qa-num">Q{{ idx + 1 }}</span>
                  <span class="st-qa-q">{{ qa.q }}</span>
                  <span class="st-qa-arrow">{{ openQaIdx === idx ? "▾" : "▸" }}</span>
                </button>
                <div v-if="openQaIdx === idx" class="st-qa-body">
                  <p class="st-qa-a">{{ qa.a }}</p>
                  <div class="st-qa-tip">💡 <strong>面试官加分点评：</strong>{{ qa.tip }}</div>
                </div>
              </div>
            </div>

            <!-- 子页 3：随堂自测 -->
            <div v-else class="st-quiz-pane">
              <div class="st-quiz-head">
                <span>已完成 {{ Object.keys(quizAnswers).length }} / {{ currentTutorial.quizzes.length }} 题</span>
                <button v-if="Object.keys(quizAnswers).length > 0" type="button" class="st-link-btn" @click="resetQuiz">↺ 重做本关自测</button>
              </div>

              <div class="st-quiz-list">
                <div v-for="(qz, qi) in currentTutorial.quizzes" :key="qi" class="st-quiz-card">
                  <div class="st-quiz-q">
                    <span class="st-quiz-idx">第 {{ qi + 1 }} 题</span>
                    {{ qz.q }}
                  </div>
                  <div class="st-quiz-opts">
                    <button
                      v-for="(opt, oi) in qz.options"
                      :key="oi"
                      type="button"
                      :class="[
                        'st-quiz-opt',
                        {
                          correct: quizAnswers[qi] !== undefined && oi === qz.answer,
                          wrong: quizAnswers[qi] === oi && oi !== qz.answer,
                          chosen: quizAnswers[qi] === oi,
                        },
                      ]"
                      @click="selectQuizOption(qi, oi)"
                    >
                      <span class="st-opt-letter">{{ String.fromCharCode(65 + oi) }}</span>
                      <span>{{ opt }}</span>
                    </button>
                  </div>
                  <div
                    v-if="quizAnswers[qi] !== undefined"
                    :class="['st-quiz-explain', quizAnswers[qi] === qz.answer ? 'ok' : 'err']"
                  >
                    <strong>{{ quizAnswers[qi] === qz.answer ? "✅ 回答正确" : "❌ 选错了" }}：</strong>{{ qz.explain }}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 右栏 Tab 2：核心 Python MVP 源码 -->
          <div v-else-if="rightTab === 'code'" class="st-code-pane">
            <div class="st-code-top">
              <span>{{ currentScene.className }} · 最小可运行参考代码</span>
              <button type="button" class="st-mini-btn" @click="copyCode">
                {{ copied ? "✅ 已复制" : "📋 复制" }}
              </button>
            </div>
            <pre class="st-code-box"><code v-html="highlightCode(currentScene.pythonCode, 'python')"></code></pre>
            <p class="st-code-note">
              💡 这段代码展示了生产级最小实现骨架，可直接复制到本地 Python 环境运行；想在浏览器里零配置动手练习，请点上方「🧪 改 Bug 挑战」。
            </p>
          </div>

          <!-- 右栏 Tab 3：纯本地 Pyodide 改 Bug 挑战（零联网、零 API Key） -->
          <div v-else-if="rightTab === 'challenge' && currentExtra" class="st-challenge-pane">
            <div class="st-ch-card">
              <div class="st-ch-goal"><strong>🎯 破关任务：</strong>{{ currentExtra.challengeGoal }}</div>
              <div class="st-ch-sec">🔒 纯本地 WebAssembly Python 运行，使用内存 Mock，不联网也不接触任何 API Key。</div>
              <div class="st-ch-btns">
                <button type="button" class="st-mini-btn" @click="showHint = !showHint">
                  {{ showHint ? "隐藏提示" : "💡 思路提示" }}
                </button>
                <button type="button" class="st-mini-btn" @click="showSolution = !showSolution">
                  {{ showSolution ? "隐藏答案" : "🔑 参考修复" }}
                </button>
              </div>
              <div v-if="showHint" class="st-ch-hint">💡 {{ currentExtra.challengeHint }}</div>
              <pre v-if="showSolution" class="st-code-box small"><code v-html="highlightCode(currentExtra.challengeSolution, 'python')"></code></pre>
            </div>

            <PythonRunner
              :key="currentScene.id"
              :title="currentExtra.challengeTitle"
              :initial-code="currentExtra.challengeCode"
            />
          </div>
        </div>
      </aside>
    </div>

    <!-- 独立模型配置弹窗（与主站 AI 助手完全隔离存储） -->
    <div v-if="showConfigModal" class="st-modal-mask" @click.self="showConfigModal = false">
      <div class="st-modal">
        <div class="st-modal-head">
          <div>
            <strong>⚙️ 场景实验室 · 独立模型配置</strong>
            <div class="st-modal-sub">配置仅用于本实验室，与全站其他页面互不干扰</div>
          </div>
          <button type="button" class="st-close-btn" @click="showConfigModal = false">✕</button>
        </div>

        <div class="st-modal-sec">
          🔒 <strong>零泄露承诺</strong>：API Key 仅保存在你本机浏览器的 <code>localStorage</code>，所有真实模型请求均由本机浏览器 JS 直接发往你填写的 Base URL，绝不经过任何第三方服务器。
        </div>

        <div class="st-preset-row">
          <span>快捷预设：</span>
          <button type="button" class="st-chip" @click="applyPreset('deepseek')">DeepSeek</button>
          <button type="button" class="st-chip" @click="applyPreset('qwen')">通义千问</button>
          <button type="button" class="st-chip" @click="applyPreset('openai')">OpenAI</button>
          <button type="button" class="st-chip" @click="applyPreset('ollama')">Ollama 本地</button>
          <button type="button" class="st-chip" @click="applyPreset('mock')">清空（仅 JS 沙盒）</button>
        </div>

        <div class="st-form">
          <label>
            <span>API Base URL（OpenAI 兼容格式）</span>
            <input v-model="modelCfg.baseUrl" type="text" placeholder="https://api.deepseek.com/v1" />
          </label>
          <label>
            <span>模型名称（Model）</span>
            <input v-model="modelCfg.model" type="text" placeholder="deepseek-chat" />
          </label>
          <label>
            <span>API Key（留空则默认使用零 Key 本地 JS 沙盒）</span>
            <input v-model="modelCfg.apiKey" type="password" placeholder="sk-..." />
          </label>
          <label>
            <span>默认温度 Temperature：<strong>{{ modelCfg.temperature }}</strong></span>
            <input v-model.number="modelCfg.temperature" type="range" min="0" max="1.5" step="0.1" class="st-range" />
          </label>
        </div>

        <div class="st-modal-foot">
          <span class="st-modal-tip">直连本机 Ollama 需配置 <code>OLLAMA_ORIGINS=*</code></span>
          <div class="st-modal-actions">
            <button type="button" class="st-mini-btn" @click="showConfigModal = false">取消</button>
            <button type="button" class="st-save-btn" @click="saveModelConfig">保存配置</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 全站配置与个人数据导入/导出弹窗 -->
    <div v-if="showBackupModal" class="st-modal-mask" @click.self="showBackupModal = false">
      <div class="st-modal">
        <div class="st-modal-head">
          <div>
            <strong>💾 导入 / 导出网站个人数据</strong>
            <div class="st-modal-sub">一键迁移学习进度、模型配置、主题偏好与客服数据到其他电脑</div>
          </div>
          <button type="button" class="st-close-btn" @click="showBackupModal = false">✕</button>
        </div>

        <div class="st-modal-sec">
          🔒 全程在浏览器本地打包为 JSON 文件，不上传任何云端服务器。换新电脑后打开本页点击「导入」即可原样恢复。
        </div>

        <label class="st-check-row">
          <input v-model="backupIncludeKeys" type="checkbox" />
          <span>导出时包含 API Key（自己换电脑勾选；发给他人请取消勾选以脱敏）</span>
        </label>

        <div class="st-backup-actions">
          <button type="button" class="st-save-btn" @click="handleStudioExport">
            📤 导出全站 JSON 备份
          </button>
          <label class="st-mini-btn st-import-lbl">
            📥 选择 JSON 文件导入
            <input type="file" accept="application/json,.json" style="display: none" @change="handleStudioImport" />
          </label>
        </div>

        <div v-if="backupFeedback" :class="['st-backup-tip', backupFeedbackOk ? 'ok' : 'err']">
          {{ backupFeedback }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { withBase } from "vuepress/client";
import { AGENT_SCENES, type AgentScene, type LabTraceStep } from "./agentLabData";
import { AGENT_LAB_EXTRAS, type SceneLabExtra } from "./agentLabExtras";
import { AGENT_LAB_TUTORIALS, type StepTutorial } from "./agentLabTutorials";
import {
  buildDynamicMock,
  createEmptySessionState,
  executeRealBrowserFetch,
  resolveSceneId,
} from "./agentLabEngine";
import { downloadSiteBackup, importSiteBackupText } from "./siteDataBackup";
import { highlightCode } from "./codeHighlight";
import PythonRunner from "./PythonRunner.vue";

interface RunRecord {
  id: number;
  prompt: string;
  answer: string;
  trace: LabTraceStep[];
  traceOpen: boolean;
  guardEnabled: boolean;
  modeLabel: string;
  totalMs: number;
}

const STUDIO_CFG_KEY = "py_llm_study_toy_lab_cfg_v1";
const STUDIO_THEME_KEY = "py_llm_study_toy_theme_v1";
const totalScenes = AGENT_SCENES.length;

const isDark = ref(false);
const showLeft = ref(true);
const showRight = ref(true);
const showKnobs = ref(false);
const showMobilePanel = ref(false);
const showConfigModal = ref(false);
const showBackupModal = ref(false);
const backupIncludeKeys = ref(true);
const backupFeedback = ref("");
const backupFeedbackOk = ref(true);
const mobilePane = ref<"nav" | "play" | "doc">("play");
const rightTab = ref<"tutorial" | "code" | "challenge">("tutorial");
const tutorialSubTab = ref<"article" | "qa" | "quiz">("article");
const openQaIdx = ref<number | null>(0);
const quizAnswers = reactive<Record<number, number>>({});

const currentSceneId = ref<string>(AGENT_SCENES[0].id);
const runMode = ref<"mock" | "real">("mock");
const guardEnabled = ref<boolean>(true);
const lastRunGuard = ref<boolean>(true);
const speedKey = ref<"slow" | "normal" | "fast">("normal");
const activeStepHint = ref<string>("");
const activeFlowIdx = ref<number>(-1);
const isRunning = ref<boolean>(false);
const promptInput = ref<string>("");
const copied = ref<boolean>(false);
const showHint = ref<boolean>(false);
const showSolution = ref<boolean>(false);
const runRecords = ref<RunRecord[]>([]);
const feedEl = ref<HTMLElement | null>(null);
const knobValues = reactive<Record<string, any>>({});
const sessionState = reactive(createEmptySessionState());

const modelCfg = reactive({
  baseUrl: "https://api.deepseek.com/v1",
  model: "deepseek-chat",
  apiKey: "",
  temperature: 0.3,
});

const SPEEDS = [
  { key: "slow", label: "0.5x", stepMs: 1200, charStep: 2, charMs: 26 },
  { key: "normal", label: "1x", stepMs: 650, charStep: 4, charMs: 20 },
  { key: "fast", label: "2x", stepMs: 260, charStep: 8, charMs: 12 },
] as const;

const currentSpeed = computed(() => SPEEDS.find((s) => s.key === speedKey.value) || SPEEDS[1]);
const hasRealConfig = computed(() => Boolean(modelCfg.apiKey.trim() && modelCfg.baseUrl.trim() && modelCfg.model.trim()));

const currentIndex = computed(() => {
  const idx = AGENT_SCENES.findIndex((s) => s.id === currentSceneId.value);
  return idx >= 0 ? idx : 0;
});
const currentScene = computed<AgentScene>(() => AGENT_SCENES[currentIndex.value]);
const currentExtra = computed<SceneLabExtra | undefined>(() => AGENT_LAB_EXTRAS[currentScene.value.id]);
const currentTutorial = computed<StepTutorial | undefined>(() => AGENT_LAB_TUTORIALS[currentScene.value.id]);
const isStatefulScene = computed(
  () => currentScene.value.id === "04-memory-window" || currentScene.value.id === "05-long-term-memory"
);
const memoryBadgeText = computed(() => {
  if (currentScene.value.id === "04-memory-window") {
    return `🧠 已记 ${Math.floor(sessionState.chatHistory.length / 2)} 轮`;
  }
  if (currentScene.value.id === "05-long-term-memory") {
    return `🧠 画像 ${Object.keys(sessionState.userProfile).length} 项`;
  }
  return "";
});

const groupedScenes = computed(() => {
  const map = new Map<string, AgentScene[]>();
  for (const sc of AGENT_SCENES) {
    if (!map.has(sc.arc)) map.set(sc.arc, []);
    map.get(sc.arc)!.push(sc);
  }
  return Array.from(map.entries()).map(([arc, items]) => ({ arc, items }));
});

const router = useRouter();

function resolveLink(path: string): string {
  return withBase(path);
}

function navigateTo(path: string) {
  router.push(path);
}

function clearSessionState() {
  sessionState.chatHistory.splice(0, sessionState.chatHistory.length);
  Object.keys(sessionState.userProfile).forEach((k) => delete sessionState.userProfile[k]);
  sessionState.profileHistory.splice(0, sessionState.profileHistory.length);
}

function resetSessionMemory() {
  clearSessionState();
  runRecords.value = [];
  activeFlowIdx.value = -1;
  activeStepHint.value = "🔄 已重置本关记忆与画像，可以重新开始多轮对话";
}

function resetKnobs() {
  Object.keys(knobValues).forEach((k) => delete knobValues[k]);
  if (currentExtra.value) {
    for (const k of currentExtra.value.knobs) {
      knobValues[k.key] = k.defaultValue;
    }
  }
}

function syncFromHash() {
  if (typeof window === "undefined") return;
  const h = window.location.hash.replace(/^#/, "").toLowerCase();
  const m = h.match(/^step(\d{2})$/);
  if (m) {
    const target = AGENT_SCENES.find((s) => s.num === m[1]);
    if (target) {
      currentSceneId.value = target.id;
      return;
    }
  }
  const mapped = resolveSceneId(h);
  const byId = AGENT_SCENES.find((s) => s.id.toLowerCase() === mapped);
  if (byId) currentSceneId.value = byId.id;
}

function selectScene(id: string) {
  if (isRunning.value) return;
  currentSceneId.value = id;
  mobilePane.value = "play";
  const sc = AGENT_SCENES.find((s) => s.id === id);
  if (sc && typeof window !== "undefined") {
    const newHash = `#step${sc.num}`;
    if (window.location.hash !== newHash) {
      window.history.replaceState(null, "", newHash);
    }
    window.dispatchEvent(new Event("pwa-route-updated"));
  }
}

function selectQuizOption(qIdx: number, optIdx: number) {
  quizAnswers[qIdx] = optIdx;
}

function resetQuiz() {
  Object.keys(quizAnswers).forEach((k) => delete quizAnswers[Number(k)]);
}

watch(
  currentSceneId,
  () => {
    promptInput.value = "";
    runRecords.value = [];
    activeFlowIdx.value = -1;
    activeStepHint.value = "";
    guardEnabled.value = true;
    lastRunGuard.value = true;
    showHint.value = false;
    showSolution.value = false;
    showMobilePanel.value = false;
    tutorialSubTab.value = "article";
    openQaIdx.value = 0;
    resetQuiz();
    clearSessionState();
    resetKnobs();
  },
  { immediate: true }
);

function toggleTheme() {
  isDark.value = !isDark.value;
  if (typeof window !== "undefined") {
    localStorage.setItem(STUDIO_THEME_KEY, isDark.value ? "dark" : "light");
  }
}

function applyPreset(name: string) {
  if (name === "deepseek") {
    modelCfg.baseUrl = "https://api.deepseek.com/v1";
    modelCfg.model = "deepseek-chat";
  } else if (name === "qwen") {
    modelCfg.baseUrl = "https://dashscope.aliyuncs.com/compatible-mode/v1";
    modelCfg.model = "qwen-plus";
  } else if (name === "openai") {
    modelCfg.baseUrl = "https://api.openai.com/v1";
    modelCfg.model = "gpt-4o-mini";
  } else if (name === "ollama") {
    modelCfg.baseUrl = "http://localhost:11434/v1";
    modelCfg.model = "qwen2.5:7b";
    modelCfg.apiKey = "ollama";
  } else {
    modelCfg.apiKey = "";
  }
}

function saveModelConfig() {
  if (typeof window !== "undefined") {
    localStorage.setItem(STUDIO_CFG_KEY, JSON.stringify(modelCfg));
  }
  runMode.value = hasRealConfig.value ? "real" : "mock";
  showConfigModal.value = false;
}

function switchToRealMode() {
  if (!hasRealConfig.value) {
    showConfigModal.value = true;
    return;
  }
  runMode.value = "real";
}

function phaseName(phase: LabTraceStep["phase"]): string {
  const dict: Record<LabTraceStep["phase"], string> = {
    input: "输入",
    thought: "思考",
    action: "行动",
    observation: "观察",
    guard: "护栏",
    answer: "输出",
  };
  return dict[phase] || phase;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderMarkdown(raw: string): string {
  if (!raw) return "";
  const blocks: string[] = [];
  let text = raw.replace(/\r\n/g, "\n");
  text = text.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_m, lang, code) => {
    const idx = blocks.length;
    blocks.push(`<pre class="st-md-pre"><code>${highlightCode(code.replace(/\n$/, ""), lang)}</code></pre>`);
    return `@@BLOCK_${idx}@@`;
  });
  const inlineCodes: string[] = [];
  text = text.replace(/`([^`\n]+)`/g, (_m, code) => {
    const idx = inlineCodes.length;
    inlineCodes.push(`<code class="st-md-code">${escapeHtml(code)}</code>`);
    return `@@CODE_${idx}@@`;
  });
  text = escapeHtml(text);
  text = text.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/(^|\n)&gt;\s?(.+)/g, '$1<blockquote class="st-md-quote">$2</blockquote>');
  text = text.replace(/\n/g, "<br>");
  inlineCodes.forEach((html, i) => {
    text = text.replace(`@@CODE_${i}@@`, html);
  });
  blocks.forEach((html, i) => {
    text = text.replace(`@@BLOCK_${i}@@`, html);
  });
  return text;
}

function scrollFeedBottom() {
  nextTick(() => {
    if (feedEl.value) feedEl.value.scrollTop = feedEl.value.scrollHeight;
  });
}

function runWithPrompt(p: string) {
  promptInput.value = p;
  runCurrentScene();
}

async function runCurrentScene() {
  const text = promptInput.value.trim();
  if (!text || isRunning.value) return;

  promptInput.value = "";
  showMobilePanel.value = false;
  isRunning.value = true;
  lastRunGuard.value = guardEnabled.value;
  activeFlowIdx.value = 0;

  const sc = currentScene.value;
  const flowCount = sc.flowSteps.length;
  const record = reactive<RunRecord>({
    id: Date.now(),
    prompt: text,
    answer: "",
    trace: [],
    traceOpen: false,
    guardEnabled: guardEnabled.value,
    modeLabel: runMode.value === "real" && hasRealConfig.value ? `直连 ${modelCfg.model}` : "JS 沙盒",
    totalMs: 0,
  });
  runRecords.value.push(record);
  scrollFeedBottom();

  try {
    if (runMode.value === "real" && hasRealConfig.value) {
      const res = await executeRealBrowserFetch({
        sc,
        text,
        guardEnabled: guardEnabled.value,
        knobValues,
        modelCfg,
        state: sessionState,
        onStep: (step, flowIdx, hint) => {
          record.trace.push(step);
          record.totalMs += step.ms;
          activeFlowIdx.value = flowIdx;
          activeStepHint.value = hint;
          scrollFeedBottom();
        },
      });
      record.answer = res.answer;
      record.totalMs = res.totalMs;
      activeFlowIdx.value = flowCount;
      activeStepHint.value = "✅ 回复完成（点击消息上方「执行轨迹」可展开查看细节）";
      scrollFeedBottom();
      return;
    }

    const { trace, answer } = buildDynamicMock(
      sc,
      currentExtra.value,
      text,
      guardEnabled.value,
      knobValues,
      sessionState
    );
    for (let i = 0; i < trace.length; i++) {
      const stepObj = trace[i];
      activeFlowIdx.value = Math.min(
        flowCount - 1,
        Math.round((i / Math.max(1, trace.length - 1)) * (flowCount - 1))
      );
      activeStepHint.value = `⏳ 第 ${i + 1}/${trace.length} 步：${stepObj.label}`;
      record.trace.push(stepObj);
      record.totalMs += stepObj.ms;
      scrollFeedBottom();
      await new Promise((r) => setTimeout(r, currentSpeed.value.stepMs));
    }

    activeFlowIdx.value = flowCount;
    activeStepHint.value = "✍️ 正在流式生成答复...";
    let idx = 0;
    while (idx < answer.length) {
      const sp = currentSpeed.value;
      record.answer += answer.slice(idx, idx + sp.charStep);
      idx += sp.charStep;
      scrollFeedBottom();
      await new Promise((r) => setTimeout(r, sp.charMs));
    }
    activeStepHint.value = "✅ 回复完成（点击消息上方「执行轨迹」可展开查看细节）";
  } catch (err: any) {
    record.answer = `❌ 请求失败：${err?.message || String(err)}（请检查独立模型配置或切回 JS 沙盒）`;
  } finally {
    isRunning.value = false;
  }
}

async function copyCode() {
  if (typeof navigator === "undefined" || !navigator.clipboard) return;
  try {
    await navigator.clipboard.writeText(currentScene.value.pythonCode);
    copied.value = true;
    setTimeout(() => (copied.value = false), 1500);
  } catch {
    // 忽略
  }
}

function hydrateLocalData() {
  if (typeof window === "undefined") return;
  isDark.value = localStorage.getItem(STUDIO_THEME_KEY) === "dark";
  try {
    const savedCfg = localStorage.getItem(STUDIO_CFG_KEY);
    if (savedCfg) Object.assign(modelCfg, JSON.parse(savedCfg));
  } catch {
    // 忽略
  }
}

function handleStudioExport() {
  const res = downloadSiteBackup(backupIncludeKeys.value);
  backupFeedbackOk.value = true;
  backupFeedback.value = `✅ 已导出 ${res.count} 项全站个人数据到 ${res.filename}`;
}

function handleStudioImport(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const res = importSiteBackupText(String(reader.result || ""));
    backupFeedbackOk.value = res.ok;
    backupFeedback.value = res.message;
    if (res.ok) hydrateLocalData();
  };
  reader.readAsText(file, "utf-8");
  input.value = "";
}

onMounted(() => {
  if (typeof window !== "undefined") {
    hydrateLocalData();
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    window.addEventListener("site-config-imported", hydrateLocalData);
  }
});

onBeforeUnmount(() => {
  if (typeof window !== "undefined") {
    window.removeEventListener("hashchange", syncFromHash);
    window.removeEventListener("site-config-imported", hydrateLocalData);
  }
});
</script>

<style scoped>
/* ===== 浅色纯白主题（默认）与暗色护眼主题变量 ===== */
.studio-root.theme-light {
  --bg-app: #ffffff;
  --bg-panel: #ffffff;
  --bg-subtle: #f8fafc;
  --bg-card: #ffffff;
  --bg-hover: #f1f5f9;
  --border: #e5e7eb;
  --border-soft: #f1f5f9;
  --text-main: #0f172a;
  --text-sub: #334155;
  --text-muted: #64748b;
  --accent: #2563eb;
  --accent-soft: #eff6ff;
  --accent-border: #bfdbfe;
  --ok-bg: #ecfdf5;
  --ok-border: #a7f3d0;
  --ok-text: #047857;
  --warn-bg: #fef2f2;
  --warn-border: #fecaca;
  --warn-text: #b91c1c;
  --code-bg: #f8fafc;
  --code-text: #0f172a;
}

.studio-root.theme-dark {
  --bg-app: #0b0f19;
  --bg-panel: #111827;
  --bg-subtle: #161f30;
  --bg-card: #111827;
  --bg-hover: #1e293b;
  --border: #243044;
  --border-soft: #1c2638;
  --text-main: #f1f5f9;
  --text-sub: #cbd5e1;
  --text-muted: #94a3b8;
  --accent: #3b82f6;
  --accent-soft: rgba(59, 130, 246, 0.16);
  --accent-border: rgba(59, 130, 246, 0.42);
  --ok-bg: rgba(16, 185, 129, 0.14);
  --ok-border: rgba(16, 185, 129, 0.38);
  --ok-text: #34d399;
  --warn-bg: rgba(239, 68, 68, 0.14);
  --warn-border: rgba(239, 68, 68, 0.4);
  --warn-text: #f87171;
  --code-bg: #0d1320;
  --code-text: #e2e8f0;
}

.studio-root {
  position: fixed;
  inset: 0;
  z-index: 100;
  width: 100vw;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  background: var(--bg-app);
  color: var(--text-main);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif;
  overflow: hidden;
  box-sizing: border-box;
}
.studio-root *,
.studio-root *::before,
.studio-root *::after {
  box-sizing: border-box;
}

/* 顶部应用栏 */
.st-header {
  height: 54px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 0 16px;
  background: var(--bg-panel);
  border-bottom: 1px solid var(--border);
}
.st-head-left, .st-head-right {
  display: flex;
  align-items: center;
  gap: 8px;
}
.st-back-btn {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-sub) !important;
  font-size: 12.5px;
  font-weight: 600;
  text-decoration: none !important;
  white-space: nowrap;
}
.st-back-btn:hover { background: var(--bg-hover); }
.st-brand {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 14.5px;
}
.st-logo { font-size: 17px; }
.st-step-pill {
  font-size: 11.5px;
  font-weight: 700;
  font-family: ui-monospace, monospace;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent);
  border: 1px solid var(--accent-border);
}
.st-sec-pill {
  font-size: 11.5px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--ok-bg);
  color: var(--ok-text);
  border: 1px solid var(--ok-border);
}
.st-icon-btn, .st-cfg-btn, .st-theme-btn {
  height: 34px;
  padding: 0 11px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-panel);
  color: var(--text-sub);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.st-icon-btn:hover, .st-cfg-btn:hover, .st-theme-btn:hover { background: var(--bg-hover); }
.st-cfg-btn.connected {
  background: var(--accent-soft);
  border-color: var(--accent-border);
  color: var(--accent);
}

.st-mobile-scene-title {
  display: none;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--text-main);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.st-mobile-bar {
  display: none;
  flex-shrink: 0;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  padding: 6px 10px;
  background: var(--bg-panel);
  border-bottom: 1px solid var(--border);
}
.st-mobile-bar button {
  height: 34px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-sub);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.st-mobile-bar button.active {
  background: var(--accent);
  border-color: var(--accent);
  color: #ffffff;
}
.st-mobile-strip {
  display: none;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.st-mob-strip-right {
  display: flex;
  align-items: center;
  gap: 6px;
}
.st-mob-ab {
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid var(--border);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.st-mob-ab.on {
  background: var(--ok-bg);
  border-color: var(--ok-border);
  color: var(--ok-text);
}
.st-mob-ab.off {
  background: var(--warn-bg);
  border-color: var(--warn-border);
  color: var(--warn-text);
}
.st-stage-collapsible {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

/* 三栏主体 */
.st-workspace {
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: hidden;
}

/* 左栏目录 */
.st-left {
  width: 256px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: var(--bg-panel);
  border-right: 1px solid var(--border);
  min-height: 0;
}
.st-nav-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 12px 10px 14px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.st-arc-title {
  font-size: 11px;
  font-weight: 700;
  color: var(--text-muted);
  padding: 0 8px 6px;
  letter-spacing: 0.02em;
}
.st-step-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 9px;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-sub);
  cursor: pointer;
  text-align: left;
  margin-bottom: 3px;
  transition: background 0.15s ease, border-color 0.15s ease;
}
.st-step-item:hover { background: var(--bg-hover); }
.st-step-item.active {
  background: var(--accent-soft);
  border-color: var(--accent-border);
  color: var(--text-main);
}
.st-step-num {
  width: 24px;
  height: 24px;
  border-radius: 7px;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  font-size: 11px;
  font-weight: 700;
  font-family: ui-monospace, monospace;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.st-step-item.active .st-step-num { background: var(--accent); border-color: var(--accent); color: #ffffff; }
.st-step-meta { flex: 1; min-width: 0; }
.st-step-name { font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.st-step-cls { font-size: 11px; color: var(--text-muted); font-family: ui-monospace, monospace; }
.st-prio-dot {
  font-size: 10px;
  font-weight: 700;
  padding: 1px 5px;
  border-radius: 5px;
  flex-shrink: 0;
}
.st-prio-dot.a { background: var(--accent-soft); color: var(--accent); }
.st-prio-dot.b { background: var(--bg-subtle); color: var(--text-muted); }
.st-left-foot {
  padding: 10px 12px;
  border-top: 1px solid var(--border-soft);
}
.st-capstone-link {
  display: block;
  text-align: center;
  padding: 8px 10px;
  border-radius: 9px;
  background: var(--accent);
  color: #ffffff !important;
  font-size: 12.5px;
  font-weight: 600;
  text-decoration: none !important;
}

/* 中栏对话框 */
.st-center {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: var(--bg-app);
  min-height: 0;
}
.st-stage-head {
  flex-shrink: 0;
  padding: 11px 18px;
  background: var(--bg-panel);
  border-bottom: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.st-stage-title-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  flex-wrap: wrap;
}
.st-stage-h1 {
  margin: 0;
  font-size: 16.5px;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  color: var(--text-main);
}
.st-num-badge {
  font-size: 11.5px;
  font-family: ui-monospace, monospace;
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--accent);
  color: #ffffff;
}
.st-cls-chip {
  font-size: 12px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  color: var(--text-sub);
}
.st-stage-sub {
  margin: 3px 0 0;
  font-size: 12.5px;
  color: var(--text-muted);
}
.st-mode-pills { display: flex; gap: 5px; }
.st-mode-pill {
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-sub);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.st-mode-pill.active {
  background: var(--accent);
  border-color: var(--accent);
  color: #ffffff;
}

.st-control-strip {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.st-ab-switch { display: flex; gap: 6px; flex-wrap: wrap; }
.st-ab-btn {
  padding: 5px 11px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-sub);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.st-ab-btn.off.active {
  background: var(--warn-bg);
  border-color: var(--warn-border);
  color: var(--warn-text);
}
.st-ab-btn.on.active {
  background: var(--ok-bg);
  border-color: var(--ok-border);
  color: var(--ok-text);
}
.st-control-right { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.st-mem-badge {
  font-size: 11.5px;
  font-weight: 700;
  padding: 4px 9px;
  border-radius: 999px;
  background: var(--accent-soft);
  border: 1px solid var(--accent-border);
  color: var(--accent);
}
.st-mini-btn {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-panel);
  color: var(--text-sub);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.st-mini-btn:hover { background: var(--bg-hover); }
.st-mini-btn.active { background: var(--accent-soft); border-color: var(--accent-border); color: var(--accent); }
.st-mini-btn:disabled { opacity: 0.45; cursor: not-allowed; }

/* 调参抽屉 */
.st-knobs-drawer {
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.st-knobs-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 10px;
}
.st-knob-card {
  background: var(--bg-panel);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.st-knob-top { display: flex; justify-content: space-between; font-size: 12px; font-weight: 600; color: var(--text-sub); }
.st-knob-val { font-family: ui-monospace, monospace; color: var(--accent); }
.st-range { width: 100%; accent-color: var(--accent); }
.st-select, .st-text-input {
  width: 100%;
  box-sizing: border-box;
  padding: 5px 8px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-main);
  font-size: 12px;
}
.st-knob-tip { font-size: 11px; color: var(--text-muted); }
.st-knobs-foot { display: flex; justify-content: space-between; align-items: center; font-size: 11.5px; color: var(--text-muted); }
.st-link-btn { border: none; background: transparent; color: var(--accent); font-size: 12px; font-weight: 600; cursor: pointer; }

/* 流程图 */
.st-pipeline {
  padding: 8px 12px;
  border-radius: 10px;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
}
.st-pipe-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 7px;
  flex-wrap: wrap;
}
.st-pipe-status { font-size: 11.5px; font-weight: 600; color: var(--text-sub); }
.st-speed-pills { display: flex; gap: 4px; }
.st-speed-btn {
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--bg-panel);
  color: var(--text-muted);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}
.st-speed-btn.active { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); }
.st-pipe-nodes { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; }
.st-pipe-node {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  border-radius: 7px;
  border: 1px solid var(--border);
  background: var(--bg-panel);
  color: var(--text-sub);
  font-size: 12px;
  transition: all 0.25s ease;
}
.st-pipe-node.active {
  background: var(--accent);
  border-color: var(--accent);
  color: #ffffff;
  box-shadow: 0 0 0 3px var(--accent-soft);
}
.st-pipe-node.passed { background: var(--ok-bg); border-color: var(--ok-border); color: var(--ok-text); }
.st-pipe-node.broken { background: var(--warn-bg); border-color: var(--warn-border); color: var(--warn-text); }
.st-node-idx {
  width: 16px;
  height: 16px;
  border-radius: 999px;
  background: rgba(128, 128, 128, 0.16);
  font-size: 10.5px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.st-pipe-arrow { color: var(--text-muted); font-size: 11px; font-weight: 700; }

/* 中间真实对话流 */
.st-feed {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 20px 18px;
}
.st-chat-wrap {
  max-width: 820px;
  margin: 0 auto;
  min-height: 100%;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.st-empty-stage {
  margin: auto;
  max-width: 540px;
  text-align: center;
  padding: 24px 12px;
}
.st-empty-icon { font-size: 32px; margin-bottom: 8px; }
.st-empty-title { font-size: 16px; font-weight: 700; color: var(--text-main); margin-bottom: 6px; }
.st-empty-desc { font-size: 13px; color: var(--text-muted); line-height: 1.6; margin-bottom: 16px; }
.st-empty-actions { display: flex; flex-direction: column; gap: 8px; }
.st-sample-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-main);
  font-size: 13px;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.15s ease, background 0.15s ease;
}
.st-sample-card:hover { border-color: var(--accent); background: var(--bg-panel); }
.st-sample-tag {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--accent-soft);
  color: var(--accent);
  flex-shrink: 0;
}

.st-turn {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.st-msg-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.st-msg-row.user {
  justify-content: flex-end;
}
.st-user-bubble {
  max-width: 78%;
  padding: 10px 15px;
  border-radius: 18px;
  border-bottom-right-radius: 5px;
  background: var(--accent);
  color: #ffffff;
  font-size: 14px;
  line-height: 1.55;
  word-break: break-word;
}

.st-bot-avatar {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  flex-shrink: 0;
  margin-top: 2px;
}
.st-bot-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* 默认收缩的执行轨迹条 */
.st-trace-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: flex-start;
}
.st-trace-toggle {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-sub);
  font-size: 12px;
  cursor: pointer;
  flex-wrap: wrap;
  transition: background 0.15s ease, border-color 0.15s ease;
}
.st-trace-toggle:hover {
  background: var(--bg-hover);
  border-color: var(--accent-border);
}
.st-trace-arrow {
  font-size: 11px;
  color: var(--text-muted);
}
.st-trace-title {
  font-weight: 600;
  color: var(--text-sub);
}
.st-run-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 1px 7px;
  border-radius: 999px;
}
.st-run-badge.ok { background: var(--ok-bg); color: var(--ok-text); }
.st-run-badge.warn { background: var(--warn-bg); color: var(--warn-text); }
.st-run-mode {
  font-size: 11px;
  color: var(--text-muted);
}

.st-trace-panel {
  width: 100%;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.st-trace-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 8px;
  background: var(--bg-panel);
  border: 1px solid var(--border-soft);
}
.st-phase {
  font-size: 10.5px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 5px;
  flex-shrink: 0;
}
.p-input { background: rgba(100, 116, 139, 0.16); color: var(--text-sub); }
.p-thought { background: rgba(147, 51, 234, 0.16); color: #a855f7; }
.p-action { background: var(--accent-soft); color: var(--accent); }
.p-observation { background: rgba(14, 165, 233, 0.16); color: #0ea5e9; }
.p-guard { background: rgba(245, 158, 11, 0.18); color: #d97706; }
.p-answer { background: var(--ok-bg); color: var(--ok-text); }
.st-trace-body { flex: 1; min-width: 0; }
.st-trace-top { display: flex; justify-content: space-between; font-size: 12px; color: var(--text-main); }
.st-trace-top span { font-size: 10.5px; color: var(--text-muted); font-family: ui-monospace, monospace; }
.st-trace-detail { font-size: 11.5px; color: var(--text-muted); margin-top: 2px; line-height: 1.45; word-break: break-word; }

.st-ai-bubble {
  padding: 12px 15px;
  border-radius: 16px;
  border-top-left-radius: 4px;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  color: var(--text-main);
  font-size: 14px;
  line-height: 1.7;
  word-break: break-word;
}
.st-ai-bubble :deep(.st-md-pre) {
  margin: 8px 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--code-bg);
  border: 1px solid var(--border);
  color: var(--code-text);
  overflow-x: auto;
  font-size: 12.5px;
}
.st-ai-bubble :deep(.st-md-code) {
  background: var(--bg-hover);
  color: var(--text-main);
  padding: 1px 5px;
  border-radius: 4px;
  font-family: ui-monospace, monospace;
  font-size: 12.5px;
}
.st-ai-bubble :deep(.st-md-quote) {
  margin: 6px 0;
  padding: 4px 10px;
  border-left: 3px solid var(--accent);
  color: var(--text-sub);
}
.st-typing { color: var(--text-muted); }

/* 底部真实聊天输入区 */
.st-composer {
  flex-shrink: 0;
  padding: 10px 18px 14px;
  background: var(--bg-panel);
  border-top: 1px solid var(--border);
}
.st-composer-inner {
  max-width: 820px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.st-prompt-bar { display: flex; align-items: center; gap: 6px; overflow-x: auto; padding-bottom: 2px; }
.st-prompt-lbl { font-size: 11.5px; color: var(--text-muted); white-space: nowrap; font-weight: 600; }
.st-chip {
  white-space: nowrap;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-sub);
  font-size: 12px;
  cursor: pointer;
}
.st-chip:hover { border-color: var(--accent); color: var(--accent); }

.st-chat-box {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px 6px 14px;
  border-radius: 24px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
}
.st-chat-box:focus-within {
  border-color: var(--accent);
  background: var(--bg-panel);
  box-shadow: 0 0 0 3px var(--accent-soft);
}
.st-chat-input {
  flex: 1;
  min-width: 0;
  height: 34px;
  border: none;
  background: transparent;
  color: var(--text-main);
  font-size: 14px;
  outline: none;
}
.st-send-btn {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: none;
  background: var(--accent);
  color: #ffffff;
  font-size: 16px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.st-send-btn:hover:not(:disabled) { transform: scale(1.04); }
.st-send-btn:disabled { opacity: 0.35; cursor: not-allowed; }

/* 右栏教程 */
.st-right {
  width: 420px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: var(--bg-panel);
  border-left: 1px solid var(--border);
  min-height: 0;
}
.st-right-tabs {
  flex-shrink: 0;
  display: flex;
  gap: 6px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--border);
}
.st-rtab {
  flex: 1;
  padding: 7px 8px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-sub);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}
.st-rtab.active {
  background: var(--accent);
  border-color: var(--accent);
  color: #ffffff;
}
.st-right-body {
  flex: 1;
  overflow-y: auto;
  padding: 14px 16px 26px;
}

/* 技术书式 3 书签子导航 */
.st-book-pane { display: flex; flex-direction: column; gap: 14px; }
.st-book-tabs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 5px;
  padding: 4px;
  border-radius: 10px;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
}
.st-btab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 6px 6px;
  border-radius: 7px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}
.st-btab:hover { color: var(--text-main); }
.st-btab.active {
  background: var(--bg-panel);
  color: var(--accent);
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
}
.st-btab-badge {
  font-size: 10.5px;
  font-weight: 700;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent);
}

.st-book-summary {
  padding: 11px 13px;
  border-radius: 10px;
  background: var(--accent-soft);
  border: 1px solid var(--accent-border);
}
.st-book-summary-tag {
  font-size: 11px;
  font-weight: 700;
  color: var(--accent);
  margin-bottom: 4px;
}
.st-book-summary p {
  margin: 0;
  font-size: 13px;
  line-height: 1.65;
  color: var(--text-main);
  font-weight: 500;
}

.st-doc-flow { display: flex; flex-direction: column; gap: 16px; }
.st-doc-block h3 {
  margin: 0 0 8px;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--text-main);
  display: flex;
  align-items: center;
  gap: 6px;
}
.st-doc-block p {
  margin: 0;
  font-size: 13px;
  line-height: 1.72;
  color: var(--text-sub);
}
.st-flow-list {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12.8px;
  line-height: 1.62;
  color: var(--text-sub);
}
.st-flow-list li strong {
  display: block;
  color: var(--text-main);
  font-size: 13px;
  margin-bottom: 1px;
}
.st-compare-wrap {
  overflow-x: auto;
  border-radius: 9px;
  border: 1px solid var(--border);
}
.st-compare-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  line-height: 1.5;
}
.st-compare-table th,
.st-compare-table td {
  padding: 7px 8px;
  text-align: left;
  border-bottom: 1px solid var(--border);
  vertical-align: top;
  color: var(--text-sub);
}
.st-compare-table th {
  background: var(--bg-subtle);
  color: var(--text-main);
  font-weight: 700;
  white-space: nowrap;
}
.st-compare-table tr:last-child td { border-bottom: none; }
.st-compare-table td strong { color: var(--text-main); }

.st-doc-ul {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12.8px;
  line-height: 1.65;
  color: var(--text-sub);
}
.st-hl-list { display: flex; flex-direction: column; gap: 9px; }
.st-hl-card {
  padding: 9px 11px;
  border-radius: 9px;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
}
.st-hl-code {
  margin: 0 0 6px !important;
  padding: 7px 9px !important;
  border-radius: 7px !important;
  background: var(--code-bg) !important;
  border: 1px solid var(--border) !important;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  line-height: 1.5;
  overflow-x: auto;
  color: var(--code-text) !important;
}
.st-hl-code code { background: transparent !important; color: inherit !important; padding: 0 !important; }
.st-hl-card p { font-size: 12.5px; line-height: 1.58; color: var(--text-sub); }

/* 面试八股手风琴 */
.st-qa-list { display: flex; flex-direction: column; gap: 10px; }
.st-qa-card {
  border-radius: 10px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  overflow: hidden;
}
.st-qa-card.open { border-color: var(--accent-border); background: var(--bg-panel); }
.st-qa-head {
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border: none;
  background: transparent;
  color: var(--text-main);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
  text-align: left;
  cursor: pointer;
}
.st-qa-num {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 700;
  font-family: ui-monospace, monospace;
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--accent-soft);
  color: var(--accent);
  margin-top: 2px;
}
.st-qa-q { flex: 1; }
.st-qa-arrow { color: var(--text-muted); font-size: 12px; margin-top: 2px; }
.st-qa-body {
  padding: 0 12px 12px;
  border-top: 1px solid var(--border-soft);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.st-qa-a {
  margin: 10px 0 0;
  font-size: 12.8px;
  line-height: 1.7;
  color: var(--text-sub);
}
.st-qa-tip {
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--ok-bg);
  border: 1px solid var(--ok-border);
  color: var(--ok-text);
  font-size: 12px;
  line-height: 1.55;
}

/* 随堂交互自测 */
.st-quiz-pane { display: flex; flex-direction: column; gap: 10px; }
.st-quiz-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
}
.st-quiz-list { display: flex; flex-direction: column; gap: 12px; }
.st-quiz-card {
  padding: 12px;
  border-radius: 10px;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.st-quiz-q {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.6;
  color: var(--text-main);
}
.st-quiz-idx {
  display: inline-block;
  font-size: 11px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--accent-soft);
  color: var(--accent);
  margin-right: 5px;
}
.st-quiz-opts { display: flex; flex-direction: column; gap: 6px; }
.st-quiz-opt {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-panel);
  color: var(--text-sub);
  font-size: 12.5px;
  line-height: 1.5;
  text-align: left;
  cursor: pointer;
  transition: all 0.15s ease;
}
.st-quiz-opt:hover { border-color: var(--accent); }
.st-quiz-opt.correct {
  background: var(--ok-bg);
  border-color: var(--ok-border);
  color: var(--ok-text);
  font-weight: 600;
}
.st-quiz-opt.wrong {
  background: var(--warn-bg);
  border-color: var(--warn-border);
  color: var(--warn-text);
}
.st-opt-letter {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  font-size: 11px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.st-quiz-explain {
  padding: 8px 10px;
  border-radius: 8px;
  font-size: 12.2px;
  line-height: 1.6;
}
.st-quiz-explain.ok { background: var(--ok-bg); color: var(--ok-text); border: 1px solid var(--ok-border); }
.st-quiz-explain.err { background: var(--warn-bg); color: var(--warn-text); border: 1px solid var(--warn-border); }

.st-code-pane, .st-challenge-pane { display: flex; flex-direction: column; gap: 10px; }
.st-code-top { display: flex; justify-content: space-between; align-items: center; font-size: 12px; font-weight: 600; color: var(--text-muted); }
.st-code-box {
  margin: 0 !important;
  padding: 12px !important;
  border-radius: 10px !important;
  background: var(--code-bg) !important;
  border: 1px solid var(--border) !important;
  color: var(--code-text) !important;
  font-size: 12.5px;
  line-height: 1.6;
  overflow-x: auto;
}
.st-code-box.small { font-size: 12px; padding: 9px !important; }
.st-code-box code { background: transparent !important; color: inherit !important; padding: 0 !important; }
.st-code-note { margin: 0; font-size: 12px; color: var(--text-muted); line-height: 1.6; }

.st-ch-card {
  padding: 11px 12px;
  border-radius: 10px;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.st-ch-goal { font-size: 13px; color: var(--text-main); line-height: 1.6; }
.st-ch-sec { font-size: 11.5px; color: var(--ok-text); }
.st-ch-btns { display: flex; gap: 6px; }
.st-ch-hint {
  font-size: 12px;
  color: var(--accent);
  background: var(--accent-soft);
  border: 1px solid var(--accent-border);
  padding: 7px 10px;
  border-radius: 8px;
}

/* 弹窗 */
.st-modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.52);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  z-index: 2000;
}
.st-modal {
  width: 500px;
  max-width: 100%;
  background: var(--bg-panel);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.25);
}
.st-modal-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
.st-modal-sub { font-size: 12px; color: var(--text-muted); margin-top: 2px; }
.st-close-btn {
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-sub);
  width: 30px;
  height: 30px;
  border-radius: 8px;
  cursor: pointer;
}
.st-modal-sec {
  font-size: 12px;
  line-height: 1.55;
  padding: 9px 11px;
  border-radius: 9px;
  background: var(--ok-bg);
  border: 1px solid var(--ok-border);
  color: var(--ok-text);
}
.st-preset-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 12px; color: var(--text-muted); }
.st-form { display: flex; flex-direction: column; gap: 10px; }
.st-form label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--text-sub); }
.st-form input[type="text"], .st-form input[type="password"] {
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-main);
  font-size: 13.5px;
}
.st-modal-foot { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
.st-modal-tip { font-size: 11.5px; color: var(--text-muted); }
.st-modal-actions { display: flex; gap: 8px; }
.st-save-btn {
  padding: 7px 16px;
  border-radius: 8px;
  border: none;
  background: var(--accent);
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.st-check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: var(--text-sub);
  cursor: pointer;
}
.st-backup-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
.st-import-lbl {
  display: inline-flex;
  align-items: center;
  padding: 7px 14px;
}
.st-backup-tip {
  font-size: 12.5px;
  font-weight: 600;
  padding: 8px 10px;
  border-radius: 8px;
}
.st-backup-tip.ok { background: var(--ok-bg); color: var(--ok-text); }
.st-backup-tip.err { background: var(--warn-bg); color: var(--warn-text); }

/* 响应式平板 & 移动端适配 */
@media (max-width: 1120px) {
  .st-right { width: 330px; }
}

@media (max-width: 960px) {
  .hide-md, .hide-sm { display: none !important; }
  .st-header {
    height: 48px;
    padding: 0 10px;
    gap: 6px;
  }
  .st-head-left {
    min-width: 0;
    flex: 1;
    gap: 6px;
  }
  .st-brand {
    min-width: 0;
    flex: 1;
    gap: 6px;
  }
  .st-mobile-scene-title { display: inline-block; }
  .st-head-right { gap: 5px; flex-shrink: 0; }
  .st-mobile-bar { display: grid; }
  .st-left, .st-center, .st-right {
    display: none !important;
    width: 100% !important;
    border: none !important;
  }
  .st-left.mobile-show, .st-center.mobile-show, .st-right.mobile-show {
    display: flex !important;
  }
  .st-stage-head {
    padding: 8px 12px;
    gap: 8px;
  }
  .st-mobile-strip { display: flex; }
  .st-stage-collapsible {
    display: none;
    max-height: 46dvh;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    padding-top: 6px;
    border-top: 1px solid var(--border-soft);
  }
  .st-stage-collapsible.mobile-open {
    display: flex;
  }
  .st-stage-sub { display: none; }
  .st-feed {
    padding: 12px 12px 16px;
    -webkit-overflow-scrolling: touch;
  }
  .st-chat-wrap { gap: 14px; }
  .st-empty-stage { padding: 12px 4px; }
  .st-empty-icon { font-size: 26px; margin-bottom: 6px; }
  .st-empty-title { font-size: 15px; }
  .st-empty-desc { font-size: 12.5px; margin-bottom: 12px; }
  .st-sample-card { padding: 9px 12px; font-size: 12.5px; }
  .st-composer {
    padding: 8px 10px calc(10px + env(safe-area-inset-bottom));
  }
  .st-prompt-bar {
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
  }
  .st-prompt-bar::-webkit-scrollbar { display: none; }
  .st-prompt-lbl { display: none; }
  .st-chat-box { padding: 5px 6px 5px 13px; }
  .st-chat-input { font-size: 16px; }
  .st-nav-scroll,
  .st-right-body {
    -webkit-overflow-scrolling: touch;
    padding-bottom: calc(22px + env(safe-area-inset-bottom));
  }
  .st-step-item { padding: 10px 10px; }
  .st-right-body { padding: 12px 12px calc(22px + env(safe-area-inset-bottom)); }
  .st-modal {
    max-height: 88dvh;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    padding: 15px 16px;
  }
}

@media (max-width: 640px) {
  .hide-xs { display: none !important; }
  .st-back-btn {
    padding: 5px 9px;
    font-size: 13px;
  }
  .st-icon-btn, .st-cfg-btn, .st-theme-btn {
    height: 32px;
    padding: 0 9px;
    font-size: 14px;
  }
  .st-bot-avatar { display: none; }
  .st-user-bubble {
    max-width: 88%;
    padding: 9px 13px;
    font-size: 14.5px;
  }
  .st-ai-bubble {
    padding: 10px 12px;
    font-size: 14.5px;
    line-height: 1.65;
  }
  .st-trace-toggle {
    max-width: 100%;
    padding: 4px 9px;
    font-size: 11.5px;
    gap: 5px;
  }
  .st-trace-panel { padding: 8px; }
  .st-knobs-grid { grid-template-columns: 1fr; }
}
</style>
