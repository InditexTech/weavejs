// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Runs the agent tasks under each channel configuration and records the results.
//
//   node runner/run.mjs --agent stub:known-good --configs baseline,docs-on-disk --repeat 1
//   EVAL_AGENT_CMD='opencode run --model <provider/model> "$EVAL_PROMPT"' \
//     node runner/run.mjs --agent cmd --model-label <name> --repeat 3 --out results/<date>-baseline.json
//
// --agent       stub:known-good | stub:empty | opencode | cmd
//               opencode: `opencode run` in a private server with an empty config (none of your
//               plugins, skills, MCP servers or AGENTS.md), model from --model
//               cmd: runs $EVAL_AGENT_CMD in the workspace, with the task prompt in $EVAL_PROMPT
// --model       model for the opencode agent (default github-copilot/claude-haiku-5.5)
// --configs     comma list from lib/configs.mjs (default: all)
// --tasks       comma list of task ids (default: all)
// --repeat      runs per task and configuration (default 1)
// --site        built docs site (default ../build/site), --version (default prerelease)
// --timeout     seconds per agent run (default 600)
// --out         results file (default results/<date>-<configs>.json)

import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CONFIGS } from '../lib/configs.mjs'
import { gradeWorkspace } from '../lib/grade.mjs'
import { serveSite } from '../lib/server.mjs'
import { createWorkspace, workspaceReady, writeWorkspaceFile } from '../lib/workspace.mjs'
import { tasks } from '../tasks/tasks.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const option = (name, fallback) => {
  const index = process.argv.indexOf(`--${name}`)
  return index > -1 ? process.argv[index + 1] : fallback
}

// opencode --format json prints one event per line; `step-finish` events carry tokens and cost.
// The final step of a run may have no finish event, so totals can undercount by one step.
function parseOpencode(output) {
  const usage = { input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0, cost: 0, steps: 0 }
  for (const line of output.split('\n')) {
    let event
    try {
      event = JSON.parse(line)
    } catch {
      continue
    }
    if (event.type === 'step_start') usage.steps += 1
    if (event.type === 'step_finish' && event.part?.tokens) {
      const t = event.part.tokens
      usage.input += t.input || 0
      usage.output += t.output || 0
      usage.reasoning += t.reasoning || 0
      usage.cacheRead += t.cache?.read || 0
      usage.cacheWrite += t.cache?.write || 0
      usage.cost += event.part.cost || 0
    }
  }
  return usage.steps ? usage : undefined
}

function runCommand(command, { cwd, prompt, timeoutSeconds }) {
  return new Promise((resolvePromise) => {
    const started = Date.now()
    const child = spawn('sh', ['-c', command], { cwd, env: { ...process.env, EVAL_PROMPT: prompt }, stdio: ['ignore', 'pipe', 'pipe'] })
    let output = ''
    child.stdout.on('data', (chunk) => (output += chunk))
    child.stderr.on('data', (chunk) => (output += chunk))
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutSeconds * 1000)
    child.on('close', (code) => {
      clearTimeout(timer)
      resolvePromise({ exitCode: code, durationMs: Date.now() - started, output })
    })
  })
}

function opencodeCommand(model, configHome) {
  return `XDG_CONFIG_HOME='${configHome}' opencode run --standalone --auto --format json --model ${model} "$EVAL_PROMPT"`
}

async function runAgent(agent, task, prompt, workspace, timeoutSeconds, model, configHome) {
  if (agent === 'stub:known-good') {
    writeWorkspaceFile(workspace, task.file, readFileSync(resolve(here, '../tasks/known-good', `${task.id}.ts`), 'utf8'))
    return { exitCode: 0, durationMs: 0, output: '' }
  }
  if (agent === 'stub:empty') return { exitCode: 0, durationMs: 0, output: '' }
  const command = agent === 'opencode' ? opencodeCommand(model, configHome) : process.env.EVAL_AGENT_CMD
  if (!command) throw new Error('Set EVAL_AGENT_CMD (the task prompt is in $EVAL_PROMPT) or use --agent stub:known-good')
  return runCommand(command, { cwd: workspace, prompt, timeoutSeconds })
}

if (!workspaceReady()) {
  console.error('Run `npm install` in docs/evals first.')
  process.exit(2)
}

const agent = option('agent', 'opencode')
const model = option('model', 'github-copilot/claude-haiku-5.5')
const configHome = mkdtempSync(resolve(tmpdir(), 'weave-eval-opencode-config-'))
const configNames = (option('configs') || Object.keys(CONFIGS).join(',')).split(',')
const taskIds = option('tasks') ? option('tasks').split(',') : tasks.map((task) => task.id)
const repeat = Number(option('repeat', '1'))
const site = resolve(option('site', resolve(here, '../../build/site')))
const version = option('version', 'prerelease')
const timeoutSeconds = Number(option('timeout', '600'))
const date = new Date().toISOString().slice(0, 10)
const out = resolve(option('out', resolve(here, '../results', `${date}-${configNames.join('+')}.json`)))

const rawDir = resolve(dirname(out), 'raw', basename(out, '.json'))
const weaveVersion = option('weave-version', '5.12.0')
// The local build is a prerelease: its pages say `next`, which is not a usable npm release. Point them at a published one.
const rewrites = [['"next"', `"${weaveVersion}"`], ['@next', `@${weaveVersion}`]]
const server = configNames.some((name) => CONFIGS[name]?.needsServer) ? await serveSite(site, undefined, rewrites) : undefined
const results = []
try {
  for (const configName of configNames) {
    const config = CONFIGS[configName]
    if (!config) throw new Error(`unknown configuration ${configName}`)
    for (const taskId of taskIds) {
      const task = tasks.find((candidate) => candidate.id === taskId)
      if (!task) throw new Error(`unknown task ${taskId}`)
      for (let run = 1; run <= repeat; run += 1) {
        const workspace = createWorkspace(`${configName}-${taskId}`, task)
        config.prepare(workspace, { site, version, serverUrl: server?.url })
        const prompt = config.skills && task.skill ? `Use the ${task.skill} skill. ${task.prompt}` : task.prompt
        const agentRun = await runAgent(agent, task, prompt, workspace, timeoutSeconds, model, configHome)
        const usage = agent === 'opencode' ? parseOpencode(agentRun.output) : undefined
        mkdirSync(rawDir, { recursive: true })
        writeFileSync(resolve(rawDir, `${configName}-${taskId}-${run}.jsonl`), agentRun.output)
        const grade = await gradeWorkspace(workspace, task)
        results.push({
          config: configName,
          task: task.id,
          run,
          pass: grade.pass,
          reason: grade.reason,
          exitCode: agentRun.exitCode,
          durationMs: agentRun.durationMs,
          usage,
          workspace,
        })
        console.log(`${grade.pass ? 'pass' : 'FAIL'} ${configName} ${task.id} #${run}${grade.reason ? ` - ${grade.reason}` : ''}`)
      }
    }
  }
} finally {
  server?.close()
}

mkdirSync(dirname(out), { recursive: true })
writeFileSync(
  out,
  JSON.stringify(
    {
      run: { date, agent, model: agent === 'opencode' ? model : option('model-label', process.env.EVAL_MODEL_LABEL),
        agentCommand: agent === 'cmd' ? process.env.EVAL_AGENT_CMD : undefined, site, version, repeat, configs: configNames, tasks: taskIds },
      results,
    },
    null,
    2
  ) + '\n'
)
console.log(`results written to ${out}`)
