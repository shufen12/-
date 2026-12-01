#!/usr/bin/env node
/**
 * Antigravity Global Stop Hook: Interactive Card & UI State Guard
 *
 * Deterministically prevents dropped interactive UI cards (`ask_question`,
 * `/plan` & `/learn` `RequestFeedback` approval cards, `generative_ui`
 * `<agent-embed>`, Marketplace `<plugin-card>`, and stuck `update_steps`
 * checklists) when an LLM turn terminates prematurely with `NO_TOOL_CALL`.
 *
 * Safety guarantees:
 * - Zero external dependencies, <15ms tail-read execution.
 * - Strict single-retry cap per user turn (`continuationActive` + transcript marker).
 * - Fail-open (`{"decision":"allow"}`) on any unexpected error, cancellation, or subagent.
 * - Explicit exemption for closed-book recall quizzes & coding exercises (`ai-study-tracker` / `study-coach`).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const GUARD_MARKER = "[INTERACTIVE_CARD_GUARD]";
const ALLOW_JSON = '{"decision":"allow"}\n';
const MAX_TAIL_BYTES = 262144; // 256 KiB tail read

function readStdin(timeoutMs = 1200) {
  return new Promise((resolve) => {
    let data = "";
    let settled = false;
    const onData = (chunk) => {
      data += chunk;
    };
    const done = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      process.stdin.off("data", onData);
      process.stdin.off("end", done);
      process.stdin.off("error", done);
      try {
        process.stdin.pause();
        process.stdin.unref?.();
      } catch {}
      resolve(data);
    };
    const timer = setTimeout(done, timeoutMs);
    timer.unref();
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", onData);
    process.stdin.on("end", done);
    process.stdin.on("error", done);
  });
}

function stripFencedCode(text) {
  if (!text) return "";
  return String(text).replace(/```[\s\S]*?```/g, "\n[CODE_BLOCK]\n");
}

function parseJsonlTail(filePath, maxBytes = MAX_TAIL_BYTES) {
  try {
    if (!filePath || !fs.existsSync(filePath)) return [];
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size <= 0) return [];
    const readSize = Math.min(stat.size, maxBytes);
    const offset = Math.max(0, stat.size - readSize);
    const fd = fs.openSync(filePath, "r");
    const buf = Buffer.allocUnsafe(readSize);
    let bytesRead = 0;
    try {
      bytesRead = fs.readSync(fd, buf, 0, readSize, offset);
    } finally {
      fs.closeSync(fd);
    }
    let raw = buf.subarray(0, bytesRead).toString("utf8");
    if (offset > 0) {
      const nlIdx = raw.indexOf("\n");
      if (nlIdx === -1) return [];
      raw = raw.slice(nlIdx + 1);
    }
    const steps = [];
    for (const line of raw.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        steps.push(JSON.parse(trimmed));
      } catch {}
    }
    return steps;
  } catch {
    return [];
  }
}

function resolveTranscriptSteps(payload) {
  const convId = payload.conversationId || payload.conversation_id || "";
  let txPath = payload.transcriptPath || payload.transcript_path || "";
  if (!txPath && convId) {
    const candidate = path.join(
      os.homedir(),
      ".gemini",
      "antigravity",
      "brain",
      convId,
      ".system_generated",
      "logs",
      "transcript.jsonl"
    );
    if (fs.existsSync(candidate)) txPath = candidate;
  }
  if (!txPath) return [];

  const fullPath = txPath.endsWith("transcript.jsonl")
    ? path.join(path.dirname(txPath), "transcript_full.jsonl")
    : "";

  const fullSteps = fullPath ? parseJsonlTail(fullPath) : [];
  const baseSteps = parseJsonlTail(txPath);

  if (fullSteps.length >= baseSteps.length && fullSteps.length > 0) {
    return fullSteps;
  }
  return baseSteps;
}

/**
 * Exempt closed-book recall checks, coding/CLI drills, and tutoring exercises
 * (`ai-study-tracker`, `study-coach`) UNLESS the final paragraph explicitly
 * transitions into `/grill-me` or asks the user to choose a plan/option.
 */
export function isStudyQuizOrExercise(cleanProse, tailParagraph) {
  const hasQuizHeadingOrCue =
    /(?:开局\s*\d*\s*分钟抽查|旧知复核|2-Minute Retrieval Check|闭卷|实战题|动手写|敲完.*贴过来|答完即开新课|第一关|第二关|第三关|Tier\s*[123]\s*:|第\s*[123一二三]\s*类[：:（(\s])/i.test(
      cleanProse
    );
  if (!hasQuizHeadingOrCue) return false;

  const tailSwitchesToDecision =
    /(?:\/grill-me|设计分支|确认\s*\**\d+\s*个.*决策|确认或微调后回复|先与你确认|与您确认|选一下最终|选择最终|哪种方案|怎么选|选完我就帮你)/i.test(
      cleanProse
    );
  return !tailSwitchesToDecision;
}

function isSubagentPayloadOrSteps(payload, steps) {
  const convId = payload.conversationId || payload.conversation_id || "";
  const rootId = payload.rootConversationId || payload.root_conversation_id || "";
  const parentId = payload.parentConversationId || payload.parent_conversation_id || "";
  if (convId && rootId && rootId !== convId) return true;
  if (convId && parentId && parentId !== convId) return true;

  if (steps.length > 0) {
    const firstUser = steps.find((s) => s.type === "USER_INPUT");
    const fc = firstUser?.content || "";
    if (/You are a subagent|BROWSER_HOST_FACTS|<SUBAGENT/i.test(fc)) return true;
  }
  return false;
}

function detectActiveGrillMe(steps, lastUserIdx) {
  let lastGrillIdx = -1;
  for (let i = lastUserIdx; i >= 0; i--) {
    const s = steps[i];
    if (s.type === "USER_INPUT" && /<GRILL_ME>|\/grill-me\b/i.test(s.content || "")) {
      lastGrillIdx = i;
      break;
    }
  }
  if (lastGrillIdx === -1) {
    return { justInvoked: false, activeFollowup: false };
  }
  if (lastGrillIdx === lastUserIdx) {
    return { justInvoked: true, activeFollowup: true };
  }

  // Check if the interview already concluded between lastGrillIdx and lastUserIdx
  for (let i = lastGrillIdx + 1; i <= lastUserIdx; i++) {
    const s = steps[i];
    const c = s.content || "";
    if (s.type === "USER_INPUT" && /<(?:LEARN|PLAN|BOOST|TEAMWORK|GOAL)>/.test(c)) {
      return { justInvoked: false, activeFollowup: false };
    }
    if (s.type === "PLANNER_RESPONSE") {
      for (const tc of s.tool_calls || []) {
        const name = tc.name || tc.tool_name || "";
        if (/^(?:edit_file|write_file|mcp_.*apply_edits)$/.test(name)) {
          const targetPath = String(tc.args?.Path || tc.args?.path || "");
          if (!targetPath.includes("scratch")) {
            return { justInvoked: false, activeFollowup: false };
          }
        }
      }
      if (/(?:全部敲定|所有分支.*敲定|采访已完成)/.test(c)) {
        return { justInvoked: false, activeFollowup: false };
      }
    }
  }
  return { justInvoked: false, activeFollowup: true };
}

/**
 * Pure evaluation function over parsed steps + Stop hook payload.
 */
export function evaluateStepsForStop(steps, payload = {}) {
  const termReason = String(payload.terminationReason || "NO_TOOL_CALL");
  if (
    termReason !== "NO_TOOL_CALL" &&
    termReason !== "EXECUTOR_TERMINATION_REASON_NO_TOOL_CALL"
  ) {
    return { decision: "allow", code: "non_normal_stop" };
  }
  if (payload.continuationActive === true) {
    return { decision: "allow", code: "continuation_already_active" };
  }
  if (!Array.isArray(steps) || steps.length === 0) {
    return { decision: "allow", code: "no_steps" };
  }
  if (isSubagentPayloadOrSteps(payload, steps)) {
    return { decision: "allow", code: "subagent" };
  }

  // Find latest USER_INPUT
  let lastUserIdx = -1;
  for (let i = steps.length - 1; i >= 0; i--) {
    if (steps[i]?.type === "USER_INPUT") {
      lastUserIdx = i;
      break;
    }
  }
  if (lastUserIdx === -1) {
    return { decision: "allow", code: "no_user_input" };
  }

  const lastUserStep = steps[lastUserIdx];
  const userContent = String(lastUserStep?.content || "");
  const turnSteps = steps.slice(lastUserIdx + 1);
  if (turnSteps.length === 0) {
    return { decision: "allow", code: "empty_turn" };
  }

  // Hard idempotency check: never trigger twice after the same USER_INPUT
  for (const s of turnSteps) {
    if (String(s?.content || "").includes(GUARD_MARKER)) {
      return { decision: "allow", code: "already_guarded_this_turn" };
    }
  }

  // Locate final PLANNER_RESPONSE
  let finalPlannerIdx = -1;
  for (let i = turnSteps.length - 1; i >= 0; i--) {
    if (turnSteps[i]?.type === "PLANNER_RESPONSE") {
      finalPlannerIdx = i;
      break;
    }
  }
  if (finalPlannerIdx === -1) {
    return { decision: "allow", code: "no_planner_response" };
  }

  const finalPlanner = turnSteps[finalPlannerIdx];
  const finalToolCalls = Array.isArray(finalPlanner.tool_calls) ? finalPlanner.tool_calls : [];
  if (finalToolCalls.length > 0) {
    return { decision: "allow", code: "has_tool_calls" };
  }

  const rawContent = String(finalPlanner.content || "").trim();
  const cleanProse = stripFencedCode(rawContent).trim();
  const finalThinking = String(finalPlanner.thinking || "");

  const nonEmptyLines = cleanProse
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const lastLine = nonEmptyLines.at(-1) || "";
  const tailParagraph = nonEmptyLines.slice(-3).join("\n");

  const grillState = detectActiveGrillMe(steps, lastUserIdx);
  const isAutomationTurn = /\/automation\b/i.test(userContent);
  const isPlanOrLearnTurn = /<(?:PLAN|LEARN)>/.test(userContent);
  const studyExempt = isStudyQuizOrExercise(cleanProse, tailParagraph);

  // Collect tool calls executed in this turn
  const turnToolCalls = [];
  let askQuestionCalledInTurn = false;
  let lastUpdateStepsList = null;
  for (const s of turnSteps) {
    if (s?.type !== "PLANNER_RESPONSE") continue;
    for (const tc of s.tool_calls || []) {
      const name = tc.name || tc.tool_name || "";
      turnToolCalls.push({ name, args: tc.args || {} });
      if (name === "ask_question") askQuestionCalledInTurn = true;
      if (name === "update_steps" && Array.isArray(tc.args?.steps)) {
        lastUpdateStepsList = tc.args.steps;
      }
    }
  }

  // Helper to check if update_steps also needs cleanup alongside another issue
  const hasStuckSteps =
    Array.isArray(lastUpdateStepsList) &&
    lastUpdateStepsList.some((st) => st?.status === "in_progress") &&
    payload.fullyIdle !== false;

  const stepsSuffix = hasStuckSteps
    ? " Also update `update_steps` so no step stays stuck in `in_progress` while paused or finished."
    : "";

  // -------------------------------------------------------------------------
  // Trigger 1: Dangling colon lead-in (`：` or `:`) introducing a card/choice
  // Catches 1a66c094 L39, 88f21430 L2, e73d1224 L70, e5dbbfda L244
  // -------------------------------------------------------------------------
  if (/[:：]$/.test(lastLine) && lastLine !== "[CODE_BLOCK]") {
    const colonIntroCue =
      grillState.activeFollowup ||
      isAutomationTurn ||
      /\bask_question\b/i.test(finalThinking) ||
      /(?:确认|选择|选一|敲定|定一下|先定|下面|接下来|分支|问题|方案|节奏|预算|尺度|处理|怎么走|选项|卡片|如下|choose|select|confirm|question|option)/i.test(
        tailParagraph
      );
    if (colonIntroCue) {
      return {
        decision: "continue",
        code: "dangling_colon_card_drop",
        reason: `${GUARD_MARKER} Your response ended with a lead-in colon ("${lastLine.slice(-40)}") without invoking \`ask_question\`, so no interactive card was rendered. Immediately call \`ask_question\` now for the question/decision you just introduced (put the recommended choice first prefixed with \`(Recommended)\`). Do NOT repeat your preceding analysis or apologize—just invoke \`ask_question\` directly.${stepsSuffix}`
      };
    }
  }

  // -------------------------------------------------------------------------
  // Trigger 2: Explicit `ask_question` planned in thinking OR `/grill-me`
  // invoked without calling `ask_question` (Catches 88f21430 L4, 435d7df5 L68)
  // -------------------------------------------------------------------------
  const thinkingPlannedAskQuestion =
    /\bask_question\b/.test(finalThinking) &&
    !/(?:not\s+use\s+`?ask_question|skip\s+`?ask_question|avoid\s+`?ask_question|instead\s+of\s+`?ask_question|do\s+not\s+call\s+`?ask_question)/i.test(
      finalThinking
    );

  if (!studyExempt && thinkingPlannedAskQuestion) {
    return {
      decision: "continue",
      code: "thinking_omitted_ask_question",
      reason: `${GUARD_MARKER} You planned to use \`ask_question\` in your reasoning, but terminated the turn with zero tool calls so the user received no interactive card. Call \`ask_question\` immediately for the pending confirmation/decision (with \`(Recommended)\` first) without repeating your prose explanation.${stepsSuffix}`
    };
  }

  if (grillState.justInvoked && !askQuestionCalledInTurn) {
    return {
      decision: "continue",
      code: "grill_me_missing_first_card",
      reason: `${GUARD_MARKER} The user invoked \`/grill-me\`, which requires interviewing one design branch at a time via the \`ask_question\` tool, but \`ask_question\` was not called. Immediately invoke \`ask_question\` for the first design branch (with \`(Recommended)\` first), without repeating the text already shown.${stepsSuffix}`
    };
  }

  if (
    grillState.activeFollowup &&
    !studyExempt &&
    /[?？]$/.test(lastLine) &&
    /(?:请问|您希望|你希望|哪种|怎么选|倾向于|选择哪|是否)/.test(tailParagraph)
  ) {
    return {
      decision: "continue",
      code: "grill_me_followup_plain_question",
      reason: `${GUARD_MARKER} An active \`/grill-me\` interview is still in progress and your reply asked a choice question in plain text instead of calling \`ask_question\`. Invoke \`ask_question\` immediately with the options (recommended first) without repeating your text.${stepsSuffix}`
    };
  }

  // -------------------------------------------------------------------------
  // Trigger 3: Multi-option decision posed in plain text instead of `ask_question`
  // Catches 1a66c094 L67 (/learn 2 decisions), 435d7df5 L68
  // -------------------------------------------------------------------------
  if (!studyExempt) {
    const hasNumberedItems = /(?:^|\n)\s*1[\.、)）]\s+\S+[\s\S]*?(?:\n\s*2[\.、)）]\s+\S+)/.test(
      cleanProse
    );
    const asksStructuredDecision =
      /(?:确认\s*\**\d+\s*个.*决策|先与你确认|与您确认|需.*确认以下|确认或微调后回复|选一下打算怎么处理|请选择.*方案|回复.*序号)/.test(
        cleanProse
      );
    if (hasNumberedItems && asksStructuredDecision) {
      return {
        decision: "continue",
        code: "plain_text_multi_choice_decision",
        reason: `${GUARD_MARKER} You asked the user to confirm structured multi-option decisions in plain text without calling \`ask_question\`. Per user rules, immediately call \`ask_question\` so the user can select via interactive cards (put \`(Recommended)\` first on each question), without repeating your prior text.${stepsSuffix}`
      };
    }
  }

  // -------------------------------------------------------------------------
  // Trigger 4: Missing `/plan` or `/learn` Approval Card (`RequestFeedback: true`)
  // or missing `generative_ui` `<agent-embed>` tag
  // -------------------------------------------------------------------------
  const artifactDirNorm = String(payload.artifactDirectoryPath || "")
    .replace(/\\/g, "/")
    .toLowerCase();

  if (isPlanOrLearnTurn) {
    const hasExitPlan = turnToolCalls.some((tc) => tc.name === "exit_plan_mode");
    const planWrites = turnToolCalls.filter((tc) => {
      if (tc.name !== "write_file" && tc.name !== "edit_file") return false;
      const p = String(tc.args?.Path || "").replace(/\\/g, "/").toLowerCase();
      if (!p.endsWith(".md")) return false;
      if (p.includes("/scratch/") || p.endsWith("/walkthrough.md")) return false;
      return artifactDirNorm ? p.startsWith(artifactDirNorm) : p.includes("/antigravity/brain/");
    });
    if (
      !hasExitPlan &&
      planWrites.length > 0 &&
      !planWrites.some((tc) => tc.args?.ArtifactMetadata?.RequestFeedback === true)
    ) {
      const lastPlanPath = planWrites.at(-1).args.Path;
      return {
        decision: "continue",
        code: "missing_artifact_request_feedback",
        reason: `${GUARD_MARKER} You created/updated plan/proposal artifact "${lastPlanPath}" during \`/plan\` or \`/learn\` without setting \`ArtifactMetadata: { UserFacing: true, RequestFeedback: true }\`, so the user's interactive "Approve / Proceed" card is missing. Update its \`ArtifactMetadata\` with \`RequestFeedback: true\` and \`UserFacing: true\` now.`
      };
    }
  }

  // Check generative_ui HTML artifact missing `<agent-embed>` when inline embed was intended
  const htmlArtifactWrites = turnToolCalls.filter((tc) => {
    if (tc.name !== "write_file" && tc.name !== "edit_file") return false;
    const p = String(tc.args?.Path || "").replace(/\\/g, "/");
    const pLower = p.toLowerCase();
    if (!pLower.endsWith(".html")) return false;
    if (pLower.includes("/scratch/") || pLower.includes("/browser_sandbox/")) return false;
    return artifactDirNorm ? pLower.startsWith(artifactDirNorm) : pLower.includes("/antigravity/brain/");
  });
  if (
    htmlArtifactWrites.length > 0 &&
    /agent-embed/i.test(finalThinking) &&
    !/<agent-embed\b/i.test(rawContent)
  ) {
    const htmlPath = String(htmlArtifactWrites.at(-1).args.Path || "").replace(/\\/g, "/");
    return {
      decision: "continue",
      code: "missing_agent_embed_tag",
      reason: `${GUARD_MARKER} You created HTML widget "${htmlPath}" and intended to embed it inline, but omitted the \`<agent-embed src="file:///${htmlPath.replace(/^\/+/, "")}"></agent-embed>\` tag in your chat response. Output the \`<agent-embed>\` tag now without repeating the rest of your reply.`
    };
  }

  // -------------------------------------------------------------------------
  // Trigger 5: Stuck `update_steps` checklist card (`in_progress` at turn end)
  // Catches 435d7df5 stuck checklist state
  // -------------------------------------------------------------------------
  if (hasStuckSteps) {
    const calledAsync = turnToolCalls.some((tc) =>
      /^(?:invoke_subagent|schedule|swarm|run_workflow)$/.test(tc.name)
    );
    if (!calledAsync) {
      return {
        decision: "continue",
        code: "stuck_update_steps_in_progress",
        reason: `${GUARD_MARKER} You are ending the turn while \`update_steps\` still has step(s) marked \`in_progress\`, leaving the UI checklist spinner stuck. Call \`update_steps\` once now to mark completed steps \`done\` (or remaining steps \`pending\`/\`skipped\` if paused), then finish concisely.`
      };
    }
  }

  return { decision: "allow", code: "clean" };
}

export function evaluateStopGuard(payload = {}) {
  try {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return { decision: "allow" };
    }
    const steps = resolveTranscriptSteps(payload);
    const res = evaluateStepsForStop(steps, payload);
    if (res.decision === "continue" && res.reason) {
      return { decision: "continue", reason: res.reason };
    }
    return { decision: "allow" };
  } catch {
    return { decision: "allow" };
  }
}

async function main() {
  const raw = (await readStdin()).trim();
  if (!raw) {
    process.stdout.write(ALLOW_JSON);
    return;
  }
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    process.stdout.write(ALLOW_JSON);
    return;
  }
  const verdict = evaluateStopGuard(payload);
  process.stdout.write(JSON.stringify(verdict) + "\n");
}

const __selfPath = path.resolve(fileURLToPath(import.meta.url));
if (process.argv[1] && path.resolve(process.argv[1]).toLowerCase() === __selfPath.toLowerCase()) {
  main().catch(() => {
    process.stdout.write(ALLOW_JSON);
  });
}
