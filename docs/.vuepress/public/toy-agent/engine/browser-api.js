/**
 * ToyAgent 浏览器端 API 引擎（零后端，完整驱动 26 个智能体场景）
 * 拦截页面对 api/config、api/model、api/model/test、api/{stepId}/chat、api/{stepId}/reset 的 fetch 请求，
 * 直接在浏览器中执行 ToyAgent-JS 的 26 个场景（支持内置 Mock 剧本与任意 OpenAI 兼容真模型直连）。
 */
import { MockChatModel } from './llm/mock-chat-model.js';
import { OpenAiChatModel } from './llm/open-ai-chat-model.js';
import * as Message from './llm/message.js';
import { TutorialTutorAgent } from './agents/tutorialTutorAgent.js';

const SCENARIO_LOADERS = {
    step01: () => import('./agents/step01ChatAgent.js'),
    step02: () => import('./agents/step02PromptAgent.js'),
    step03: () => import('./agents/step03ReActAgent.js'),
    step04: () => import('./agents/step04ToolCallAgent.js'),
    step05: () => import('./agents/step05MemoryAgent.js'),
    step06: () => import('./agents/step06RouterAgent.js'),
    step07: () => import('./agents/step07RagAgent.js'),
    step08: () => import('./agents/step08WikiAgent.js'),
    step09: () => import('./agents/step09McpAgent.js'),
    'step09-real': () => import('./agents/step09McpAgent.js'),
    step10: () => import('./agents/step10SkillAgent.js'),
    step11: () => import('./agents/step11RegistryAgent.js'),
    step12: () => import('./agents/step12MultiAgent.js'),
    step13: () => import('./agents/step13SubagentAgent.js'),
    step14: () => import('./agents/step14A2AAgent.js'),
    step15: () => import('./agents/step15LoopAgent.js'),
    step16: () => import('./agents/step16WorkflowAgent.js'),
    step17: () => import('./agents/step17RuntimeAgent.js'),
    step18: () => import('./agents/step18FullAgent.js'),
    step19: () => import('./agents/step19AskAgent.js'),
    step20: () => import('./agents/step20ApprovalAgent.js'),
    step21: () => import('./agents/step21SandboxAgent.js'),
    step22: () => import('./agents/step22EventSourcedAgent.js'),
    step23: () => import('./agents/step23PluginAgent.js'),
    step24: () => import('./agents/step24HooksAgent.js'),
    step25: () => import('./agents/step25CliAgent.js'),
    step26: () => import('./agents/step26ScheduleAgent.js'),
};

const agentCache = new Map();

function isLocalBaseUrl(url) {
    return /^https?:\/\/(127\.0\.0\.1|localhost|0\.0\.0\.0|\[::1\])(?::\d+)?/i.test(String(url || ''));
}

function buildModel(stepId, modelCfg) {
    if (modelCfg && !modelCfg.mock && modelCfg.baseUrl && modelCfg.model && (modelCfg.apiKey || isLocalBaseUrl(modelCfg.baseUrl))) {
        return new OpenAiChatModel(modelCfg.baseUrl, modelCfg.apiKey || 'local-no-key', modelCfg.model);
    }
    const mockStep = stepId === 'step09-real' ? 'step09' : stepId;
    return new MockChatModel(mockStep);
}

function modelKeyOf(modelCfg) {
    if (modelCfg && !modelCfg.mock && modelCfg.baseUrl && modelCfg.model && (modelCfg.apiKey || isLocalBaseUrl(modelCfg.baseUrl))) {
        const keyTag = (modelCfg.apiKey || 'local').slice(-6);
        return `real|${modelCfg.baseUrl}|${modelCfg.model}|${keyTag}`;
    }
    return 'mock';
}

async function getOrCreateAgent(scopeId, stepId, modelCfg) {
    const loader = SCENARIO_LOADERS[stepId];
    if (!loader) throw new Error('未知场景: ' + stepId);
    const mKey = modelKeyOf(modelCfg);
    const cacheKey = `${scopeId}::${stepId}::${mKey}`;
    if (agentCache.has(cacheKey)) {
        return agentCache.get(cacheKey);
    }
    const mod = await loader();
    const clsKey = Object.keys(mod).find((k) => k.endsWith('Agent') && k !== 'Agent');
    if (!clsKey) throw new Error('未找到场景类: ' + stepId);
    const model = buildModel(stepId, modelCfg);
    const instance = new mod[clsKey](model);
    agentCache.set(cacheKey, instance);
    return instance;
}

function isRealModelCfg(modelCfg) {
    return Boolean(modelCfg && !modelCfg.mock && modelCfg.baseUrl && modelCfg.model && (modelCfg.apiKey || isLocalBaseUrl(modelCfg.baseUrl)));
}

function getOrCreateTutorAgent(scopeId, stepId, modelCfg) {
    const mKey = modelKeyOf(modelCfg);
    const cacheKey = `${scopeId}::tutor::${stepId}::${mKey}`;
    if (agentCache.has(cacheKey)) {
        return agentCache.get(cacheKey);
    }
    const real = isRealModelCfg(modelCfg);
    const model = real ? buildModel(stepId, modelCfg) : null;
    const instance = new TutorialTutorAgent(model, stepId, real);
    agentCache.set(cacheKey, instance);
    return instance;
}

function resetAgents(scopeId, stepId) {
    const prefix = `${scopeId}::${stepId}::`;
    for (const [k, agent] of agentCache.entries()) {
        if (k.startsWith(prefix)) {
            if (typeof agent.reset === 'function') agent.reset();
        }
    }
}

function resetTutorAgents(scopeId, stepId) {
    const prefix = `${scopeId}::tutor::${stepId}::`;
    for (const [k, agent] of agentCache.entries()) {
        if (k.startsWith(prefix)) {
            if (typeof agent.reset === 'function') agent.reset();
        }
    }
}

function jsonResponse(obj, status = 200) {
    return new Response(JSON.stringify(obj), {
        status,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
}

async function handleApiRequest(urlStr, init = {}) {
    const method = (init.method || 'GET').toUpperCase();
    const headers = init.headers || {};
    const scopeId = headers['X-Scope-Id'] || headers['x-scope-id'] || 'default';

    // 规范化路径（去掉查询参数和前导斜杠）
    const clean = urlStr.split('?')[0].replace(/^\/+/, '');

    if (clean === 'api/config' && method === 'GET') {
        return jsonResponse({ mode: 'mock', model: 'Mock（纯浏览器引擎）' });
    }

    if (clean === 'api/model' && method === 'GET') {
        return jsonResponse({ baseUrl: '', apiKeyMasked: '', model: '' });
    }

    if (clean === 'api/model/test' && method === 'POST') {
        try {
            const payload = JSON.parse(init.body || '{}');
            if (!payload.baseUrl || !payload.model || (!payload.apiKey && !isLocalBaseUrl(payload.baseUrl))) {
                return jsonResponse({ ok: false, error: '请填写完整的 baseUrl、model（云端接口需填写 API Key，本地模型可留空）' });
            }
            const realModel = new OpenAiChatModel(payload.baseUrl, payload.apiKey || 'local-no-key', payload.model);
            const reply = await realModel.chat([Message.user('请只回复：连接成功')]);
            return jsonResponse({ ok: true, reply });
        } catch (e) {
            const msg = e && e.message ? e.message : String(e);
            const hint = /Failed to fetch|NetworkError|Load failed/i.test(msg)
                ? '（浏览器拦截了跨域/本地网络请求：请在本地模型服务开启 CORS 允许当前站点，并放行 OPTIONS 预检请求）'
                : '';
            return jsonResponse({ ok: false, error: msg + hint });
        }
    }

    const tutorChatMatch = clean.match(/^api\/tutor\/([a-z0-9-]+)\/chat$/i);
    if (tutorChatMatch && method === 'POST') {
        const stepId = tutorChatMatch[1];
        try {
            const payload = JSON.parse(init.body || '{}');
            const message = String(payload.message || '').trim();
            const agent = getOrCreateTutorAgent(scopeId, stepId, payload.model);
            const start = performance.now();
            const answer = await agent.chat(message);
            const ms = Math.max(1, Math.round(performance.now() - start));
            const trace = typeof agent.trace === 'function' ? agent.trace() : [];
            return jsonResponse({
                id: stepId,
                name: typeof agent.name === 'function' ? agent.name() : stepId,
                answer,
                trace,
                ms,
            });
        } catch (e) {
            const msg = e && e.message ? e.message : String(e);
            const hint = /Failed to fetch|NetworkError|Load failed/i.test(msg)
                ? '（请求被浏览器拦截，如使用本地模型请开启 CORS 允许当前站点并放行 OPTIONS 预检）'
                : '';
            return jsonResponse({ error: msg + hint }, 500);
        }
    }

    const tutorResetMatch = clean.match(/^api\/tutor\/([a-z0-9-]+)\/reset$/i);
    if (tutorResetMatch && method === 'POST') {
        resetTutorAgents(scopeId, tutorResetMatch[1]);
        return jsonResponse({ ok: true });
    }

    const chatMatch = clean.match(/^api\/([a-z0-9-]+)\/chat$/i);
    if (chatMatch && method === 'POST') {
        const stepId = chatMatch[1];
        try {
            const payload = JSON.parse(init.body || '{}');
            const message = String(payload.message || '').trim();
            const agent = await getOrCreateAgent(scopeId, stepId, payload.model);
            const start = performance.now();
            const answer = await agent.chat(message);
            const ms = Math.max(1, Math.round(performance.now() - start));
            const trace = typeof agent.trace === 'function' ? agent.trace() : [];
            if (stepId === 'step09-real') {
                trace.unshift({
                    type: 'mcp',
                    label: '纯静态浏览器模式提示',
                    detail: '当前为 GitHub Pages 静态演示，已使用内置 MCP 协议模拟引擎执行完整 tools/list → tools/call 流程',
                });
            }
            return jsonResponse({
                id: stepId,
                name: typeof agent.name === 'function' ? agent.name() : stepId,
                answer,
                trace,
                ms,
            });
        } catch (e) {
            return jsonResponse({ error: e.message || String(e) }, 500);
        }
    }

    const resetMatch = clean.match(/^api\/([a-z0-9-]+)\/reset$/i);
    if (resetMatch && method === 'POST') {
        resetAgents(scopeId, resetMatch[1]);
        return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: 'Not Found: ' + clean }, 404);
}

// 挂载全局 fetch 拦截器（仅拦截相对路径 api/*，外部大模型 API 请求原样放行）
const nativeFetch = window.fetch.bind(window);
window.fetch = function (input, init) {
    const urlStr = typeof input === 'string' ? input : (input && input.url) || '';
    if (/^api\//.test(urlStr) || /\/api\/(config|model|step|tutor)/.test(urlStr)) {
        const apiPart = urlStr.includes('api/') ? urlStr.slice(urlStr.indexOf('api/')) : urlStr;
        return handleApiRequest(apiPart, init);
    }
    return nativeFetch(input, init);
};

window.__TOY_AGENT_BROWSER_ENGINE_READY__ = true;
