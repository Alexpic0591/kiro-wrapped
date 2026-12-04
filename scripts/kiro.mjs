// Reads local Kiro history (IDE sessions, CLI sessions, older IDE .chat files)
// into the same aggregate shape the Claude Code scanner produces. Read-only.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { GAP_CAP_MS, categorize, dayKey, inc, newAgg, scorePrompt, scoreReply } from './common.mjs';

const TOOL = {
  execute_bash: 'Bash', runCommand: 'Bash', shell: 'Bash', str_replace: 'Edit', strReplace: 'Edit', replace: 'Edit',
  fs_write: 'Write', create: 'Write', write: 'Write', fs_append: 'Write', read_file: 'Read', readFile: 'Read',
  read_files: 'Read', readFiles: 'Read', read: 'Read', grep_search: 'Grep', grep: 'Grep', search: 'Grep',
  file_search: 'Glob', glob: 'Glob', list_directory: 'LS', web_fetch: 'WebFetch', webFetch: 'WebFetch',
  remote_web_search: 'WebSearch', web_search: 'WebSearch', subagent: 'Agent', todo_list: 'TodoWrite', disclose_context: 'Skill',
};
const INTERNAL = new Set(['intentClassification', 'userApproval']);
const LANGS = {
  ts: 'TypeScript', tsx: 'TypeScript', js: 'JavaScript', jsx: 'JavaScript', mjs: 'JavaScript', py: 'Python', ipynb: 'Python',
  go: 'Go', rs: 'Rust', java: 'Java', swift: 'Swift', cs: 'C#', php: 'PHP', rb: 'Ruby', html: 'HTML', css: 'CSS',
  md: 'Markdown', tex: 'LaTeX', json: 'JSON', yaml: 'YAML', yml: 'YAML', toml: 'TOML', sql: 'SQL', sh: 'Shell', tf: 'Terraform',
};

// "qdev::claude-opus-4.5" -> "claude-opus-4-5", the form the model table understands.
const modelId = raw => {
  const m = String(raw || '').replace(/^.*::/, '');
  if (m === 'auto') return 'Auto';
  return m.startsWith('claude-') ? m.replace(/\./g, '-') : m;
};
const readJson = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const lines = f => {
  let s; try { s = fs.readFileSync(f, 'utf8'); } catch { return []; }
  return s.split('\n').flatMap(l => { try { return l ? [JSON.parse(l)] : []; } catch { return []; } });
};
const ls = d => { try { return fs.readdirSync(d, { withFileTypes: true }); } catch { return []; } };

export function scanKiro(year, home = os.homedir()) {
  const A = newAgg();
  const minuteMap = new Uint8Array(367 * 1440);
  const Y0 = new Date(year, 0, 1).getTime();
  const files = new Set();
  let credits = 0;
  const inYear = ts => ts && new Date(ts).getFullYear() === year;
  const day = k => (A.days[k] ||= { prompts: 0, msgs: 0, minutes: 0, tokens: 0, sessions: 0 });
  const mark = (from, to) => {
    const a = Math.max(0, Math.floor((from - Y0) / 60000)), b = Math.min(minuteMap.length - 1, Math.floor((to - Y0) / 60000));
    for (let i = a; i <= b; i++) minuteMap[i] = 1;
  };
  const model = id => { if (id) (A.models[id] ||= { msgs: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }).msgs++; };
  const reply = text => { if (typeof text === 'string' && text) scoreReply(A, text); };

  function tool(name, args = {}) {
    if (!name || INTERNAL.has(name)) return;
    const mcp = name === 'mcp' ? args.serverName : name.startsWith('mcp_') ? name.split('_')[1] : null;
    const n = mcp ? 'MCP' : TOOL[name] || name;
    if (mcp) inc(A.mcp, mcp);
    inc(A.tools, n);
    if (n === 'Agent') A.subagentsSpawned++;
    if (n === 'WebFetch') A.webFetches++;
    if (n === 'WebSearch') A.webSearches++;
    if (n === 'Bash' && typeof args.command === 'string') {
      if (/\bgit\b[^\n]*\bcommit\b/.test(args.command)) A.gitCommits++;
      if (/\bgit\b[^\n]*\bpush\b/.test(args.command)) A.gitPushes++;
    }
    // A skill is used when Kiro loads it or reads it from a config folder; the same file in a project's source does not count.
    if (name === 'disclose_context' && args.name) inc(A.skills, args.name);
    if (n === 'Read') for (const m of JSON.stringify(args).matchAll(/\.(?:kiro|agents)[\\/]+(?:[\w.-]+[\\/]+)*?([\w.-]+)[\\/]+SKILL\.md/g)) inc(A.skills, m[1]);
    if (!/^(Edit|Write|Read)$/.test(n)) return;
    const fp = args.path || args.file_path || args.file || args.targetFile;
    if (typeof fp === 'string') {
      const lang = LANGS[fp.split('.').pop().toLowerCase()];
      if (lang) inc(A.langs, lang, n === 'Read' ? 1 : 3);
      if (n !== 'Read') files.add(fp);
    }
    const body = args.newStr ?? args.file_text ?? args.text ?? args.content;
    if (n !== 'Read' && typeof body === 'string') A.linesWritten += body.split('\n').length;
  }

  function prompt(S, text, ts) {
    const d = new Date(ts);
    A.prompts++; S.prompts++; day(dayKey(d)).prompts++;
    A.hours[d.getHours()]++; A.weekdays[d.getDay()]++;
    inc(A.entrypoints, 'kiro');
    const words = scorePrompt(A, text);
    if (S.textPrompts++ < 3) S.text += ' ' + text.slice(0, 1500);
    if (!A.firstPrompt || ts < A.firstPrompt.ts) A.firstPrompt = { ts, text: text.replace(/\s+/g, ' ').slice(0, 160), project: S.project };
    if (!A.longestPrompt || words > A.longestPrompt.words) A.longestPrompt = { ts, words };
  }

  function tick(S, ts) {
    const dk = dayKey(new Date(ts));
    if (S.last && ts > S.last) {
      const add = Math.min(ts - S.last, GAP_CAP_MS);
      S.activeMs += add; day(dk).minutes += add / 60000; mark(ts - add, ts);
    }
    S.start ||= ts;
    S.end = S.last = Math.max(S.last, ts);
    S.days.add(dk);
  }

  // ---------- IDE sessions: sessions/<workspace>/<session>/{session.json,messages.jsonl} ----------
  const root = path.join(home, '.kiro', 'sessions');
  const modernDays = new Set();
  for (const w of ls(root)) for (const s of ls(path.join(root, w.name))) {
    if (!s.isDirectory()) continue;
    const dir = path.join(root, w.name, s.name);
    const meta = readJson(path.join(dir, 'session.json'));
    if (!meta) continue;
    const cwd = meta.workspacePaths?.[0] || '';
    const S = {
      project: path.basename(cwd.split(/[\\/]\.claude[\\/]worktrees[\\/]/)[0]) || 'unknown',
      start: 0, end: 0, last: 0, activeMs: 0, prompts: 0, msgs: 0, text: '', textPrompts: 0, days: new Set(),
    };
    for (const { timestamp, payload: p = {} } of lines(path.join(dir, 'messages.jsonl'))) {
      const ts = Date.parse(timestamp);
      if (!inYear(ts)) continue;
      tick(S, ts);
      const dk = dayKey(new Date(ts));
      modernDays.add(dk);
      if (p.type === 'user') {
        const text = typeof p.content === 'string' ? p.content.trim() : '';
        if (text && !text.startsWith('<') && !p._meta?.kiro?.syntheticUserMessageReason) prompt(S, text, ts);
      } else if (p.type === 'assistant') {
        A.assistantTurns++; S.msgs++; day(dk).msgs++;
        model(modelId(p.reasoningModelId || meta.modelId));
        reply(p.content);
      } else if (p.type === 'tool_call') tool(p.toolName, p.args);
      else if (p.type === 'sub_agent_start') { A.subagentsSpawned++; inc(A.agentTypes, p.subAgentName || 'general'); }
      else if (p.type === 'turn_end' && /^(cancelled|aborted)$/.test(p.stopReason)) A.interrupts++;
      else if (p.type === 'usage_summary') for (const u of p.promptTurnSummaries || []) if (u.unit === 'credit') credits += u.usage || 0;
    }
    if (!S.start) continue;
    A.files++;
    for (const k of S.days) day(k).sessions++;
    A.sessions.push({
      project: S.project, cwd, start: S.start, end: S.end, activeMin: Math.round(S.activeMs / 60000), prompts: S.prompts,
      msgs: S.msgs, tokens: 0, entry: 'kiro', cat: categorize(S.text), weekday: new Date(S.start).getDay(),
    });
  }

  // ---------- CLI sessions: subagent runs count for models and tools, not as your prompts ----------
  const cli = path.join(root, 'cli');
  for (const e of ls(cli)) {
    if (!e.name.endsWith('.json')) continue;
    const meta = readJson(path.join(cli, e.name));
    if (!meta || !inYear(Date.parse(meta.created_at))) continue;
    const sub = meta.session_created_reason === 'subagent';
    A.subagentFiles += sub ? 1 : 0;
    for (const t of meta.session_state?.conversation_metadata?.user_turn_metadatas || []) {
      model(modelId(t.model));
      for (const u of t.metering_usage || []) if (u.unit === 'credit') credits += u.value || 0;
    }
    const S = { project: path.basename(meta.cwd || '') || 'unknown', prompts: 0, text: '', textPrompts: 0 };
    for (const { kind, data } of lines(path.join(cli, e.name + 'l'))) {
      for (const b of data?.content || []) {
        if (kind === 'AssistantMessage' && b.kind === 'toolUse') tool(b.data?.name, b.data?.input);
        if (kind === 'AssistantMessage' && b.kind === 'text') reply(b.data);
        // shortcut: interactive CLI prompts count toward totals but not session time, add if Kiro CLI is used by hand.
        if (!sub && kind === 'Prompt' && b.kind === 'text' && data.meta?.timestamp) prompt(S, b.data, data.meta.timestamp * 1000);
      }
    }
  }

  // ---------- older IDE history (.chat), only for days the newer sessions do not cover ----------
  // shortcut: macOS path only, and these runs give prompts, time and model but no project or tools.
  const old = path.join(home, 'Library', 'Application Support', 'Kiro', 'User', 'globalStorage', 'kiro.kiroagent');
  const seenRun = new Set(), seenFlow = new Set();
  for (const d of ls(old)) for (const f of ls(path.join(old, d.name))) {
    if (!f.name.endsWith('.chat')) continue;
    const c = readJson(path.join(old, d.name, f.name));
    const m = c?.metadata;
    if (!m || !inYear(m.startTime) || seenRun.has(c.executionId)) continue;
    seenRun.add(c.executionId);
    const dk = dayKey(new Date(m.startTime));
    if (modernDays.has(dk)) continue;
    mark(m.startTime, Math.min(m.endTime || m.startTime, m.startTime + GAP_CAP_MS));
    A.assistantTurns++; day(dk).msgs++;
    model(modelId(m.modelId));
    if (seenFlow.has(m.workflowId)) continue;
    seenFlow.add(m.workflowId);
    const h = new Date(m.startTime);
    A.prompts++; day(dk).prompts++; A.hours[h.getHours()]++; A.weekdays[h.getDay()]++;
  }

  A.filesTouched = files.size;
  return { agg: A, minuteMap, credits: Math.round(credits) };
}
