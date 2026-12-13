/**
 * 浏览器端 Node 兼容层（VirtualFS + POSIX path + randomUUID + 受限沙箱 spawnSync）
 * 用于让 ToyAgent-JS 的 26 个场景在纯静态页面（GitHub Pages）中 100% 离线运行。
 */

const files = new Map();
const dirs = new Set(['/', 'sandbox', 'sandbox/step25', 'plugins', 'plugins/step23']);

function norm(p) {
    if (!p) return '.';
    const raw = String(p).replace(/\\/g, '/');
    const isAbs = raw.startsWith('/');
    const parts = raw.split('/').filter(Boolean);
    const out = [];
    for (const part of parts) {
        if (part === '.') continue;
        if (part === '..') {
            if (out.length > 0 && out[out.length - 1] !== '..') out.pop();
            else if (!isAbs) out.push('..');
        } else {
            out.push(part);
        }
    }
    const joined = out.join('/');
    return isAbs ? '/' + joined : (joined || '.');
}

export const path = {
    join(...args) {
        return norm(args.filter(Boolean).join('/'));
    },
    resolve(...args) {
        let acc = '/workspace';
        for (const a of args) {
            if (!a) continue;
            const s = String(a).replace(/\\/g, '/');
            acc = s.startsWith('/') ? norm(s) : norm(acc + '/' + s);
        }
        return acc;
    },
    relative(from, to) {
        const f = path.resolve(from).split('/').filter(Boolean);
        const t = path.resolve(to).split('/').filter(Boolean);
        let i = 0;
        while (i < f.length && i < t.length && f[i] === t[i]) i++;
        const up = Array(f.length - i).fill('..');
        return [...up, ...t.slice(i)].join('/') || '.';
    },
    dirname(p) {
        const n = norm(p);
        const idx = n.lastIndexOf('/');
        if (idx < 0) return '.';
        return idx === 0 ? '/' : n.slice(0, idx);
    },
    basename(p) {
        const n = norm(p);
        const idx = n.lastIndexOf('/');
        return idx < 0 ? n : n.slice(idx + 1);
    },
    normalize: norm,
};

export default path;

function keyOf(p) {
    return path.resolve(p);
}

export function existsSync(p) {
    const k = keyOf(p);
    return files.has(k) || dirs.has(k);
}

export function mkdirSync(p) {
    const k = keyOf(p);
    const parts = k.split('/').filter(Boolean);
    let cur = '';
    for (const part of parts) {
        cur += '/' + part;
        dirs.add(cur);
    }
}

export function readFileSync(p) {
    const k = keyOf(p);
    if (!files.has(k)) {
        throw new Error('ENOENT: no such file or directory, open ' + p);
    }
    return files.get(k);
}

export function writeFileSync(p, data) {
    const k = keyOf(p);
    mkdirSync(path.dirname(k));
    files.set(k, String(data ?? ''));
}

export function appendFileSync(p, data) {
    const k = keyOf(p);
    mkdirSync(path.dirname(k));
    const prev = files.has(k) ? files.get(k) : '';
    files.set(k, prev + String(data ?? ''));
}

export function unlinkSync(p) {
    files.delete(keyOf(p));
}

export function rmSync(p) {
    const k = keyOf(p);
    files.delete(k);
    dirs.delete(k);
    const prefix = k.endsWith('/') ? k : k + '/';
    for (const fk of [...files.keys()]) {
        if (fk.startsWith(prefix)) files.delete(fk);
    }
    for (const dk of [...dirs]) {
        if (dk.startsWith(prefix)) dirs.delete(dk);
    }
}

export function randomUUID() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
}

/**
 * 浏览器端受限沙箱命令模拟（仅支持 Step25 白名单：ls / pwd / echo / cat / date / wc）
 */
export function spawnSync(cmd, args = [], opts = {}) {
    const cwd = path.resolve(opts.cwd || '.');
    const prefix = cwd.endsWith('/') ? cwd : cwd + '/';

    if (cmd === 'pwd') {
        return { status: 0, stdout: cwd + '\n', stderr: '' };
    }
    if (cmd === 'echo') {
        return { status: 0, stdout: args.join(' ') + '\n', stderr: '' };
    }
    if (cmd === 'date') {
        return { status: 0, stdout: new Date().toLocaleString('zh-CN') + '\n', stderr: '' };
    }
    if (cmd === 'ls') {
        const target = args[0] ? path.resolve(cwd, args[0]) : cwd;
        const tp = target.endsWith('/') ? target : target + '/';
        const entries = new Set();
        for (const fk of files.keys()) {
            if (fk.startsWith(tp)) {
                const rest = fk.slice(tp.length);
                entries.add(rest.split('/')[0]);
            }
        }
        return { status: 0, stdout: [...entries].sort().join('\n') + '\n', stderr: '' };
    }
    if (cmd === 'cat') {
        if (!args[0]) return { status: 1, stdout: '', stderr: 'cat: missing file operand' };
        const target = path.resolve(cwd, args[0]);
        if (!files.has(target)) {
            return { status: 1, stdout: '', stderr: 'cat: ' + args[0] + ': No such file or directory' };
        }
        return { status: 0, stdout: files.get(target), stderr: '' };
    }
    if (cmd === 'wc') {
        const fileArg = args.find((a) => !a.startsWith('-'));
        if (!fileArg) return { status: 1, stdout: '', stderr: 'wc: missing file operand' };
        const target = path.resolve(cwd, fileArg);
        if (!files.has(target)) {
            return { status: 1, stdout: '', stderr: 'wc: ' + fileArg + ': No such file or directory' };
        }
        const content = files.get(target);
        const lines = content.split('\n').length - (content.endsWith('\n') ? 1 : 0);
        const words = content.trim() ? content.trim().split(/\s+/).length : 0;
        const bytes = new TextEncoder().encode(content).length;
        return { status: 0, stdout: `${lines} ${words} ${bytes} ${fileArg}\n`, stderr: '' };
    }
    return { status: 127, stdout: '', stderr: cmd + ': command not found' };
}
