---
name: study-coach
description: >-
  Universal, domain-agnostic active learning and tutoring workflow for mastering
  any unfamiliar subject (programming, languages, design tools, exams, theory,
  creative or practical skills). Use when the user asks to learn a new topic or
  unfamiliar field from scratch, says "用我的学习方法学...", "开启新领域学习",
  "按三类题出题", "继续学习", or asks for structured coaching with cross-week
  retrieval checks, 3-sentence intuition, load-adaptive practice with scaffold
  fading, objective self-checks, stepped-resistance feedback, external
  calibration, and cross-session handoff. If a workspace-specific study tracker
  or workspace rule already exists, follow it first and use this skill to
  complement rather than override it.
---

# Study Coach (Universal Structured Learning Method)

A domain-agnostic tutoring workflow designed to prevent passive tutorial watching,
short-term-memory illusion, AI crutch dependency, tutorial-to-job transfer gaps,
and schedule burnout across any unfamiliar field.

## 1. Session Start Protocol (Before Teaching Anything New)

1. **Check Workspace State**:
   - Look for an existing progress/handoff file in the active workspace (e.g.
     `学习进度*.md`, `progress*.md`, or workspace-specific rules).
   - **If found**: Read it first. Never re-interrogate the learner's baseline.
   - **If none exists (brand-new subject)**: Use the **`ask_question`** tool in
     the same turn to confirm their onboarding setup (current starting point,
     daily available hours/constraints, primary resource preference, and whether
     to initialize a persistent cross-session handoff file from
     [handoff-template.md](./resources/handoff-template.md) vs. run a lightweight
     one-off session without creating files).
2. **2-Minute Retrieval Check & Two-Tier Memory Rule**:
   - For returning sessions, briefly recap the last 1–2 sessions and active weak
     spots (plus any due cross-week spaced-repetition items).
   - **Two-Tier Memory Separation**:
     - *Core Structural Mental Models / High-Frequency Primitives* (capped at
       **<= 15 active items**): Must be recalled closed-book. Clearing an item
       across **2 separate days** only completes short-term clearance; schedule
       it for **`+7` and `+14` day cross-week re-checks** before true graduation
       (optionally trial a lightweight <= 15-card Anki deck for 7 days; drop it
       immediately if maintenance feels heavy).
     - *Lookup Reference Details* (low-frequency flags, parameter orders, rare
       maintenance commands): Route directly to `cheatsheet.md` for open lookup;
       never treat looking them up as a retention failure.
   - Ask **2 quick active-recall questions** (<= 2 min) in **plain text** (do
     **not** use `ask_question` multiple-choice cards for recall quizzes or
     practice problems, so closed-book retrieval stays intact) and verify
     answers before advancing to new material.

## 2. Teaching & Concept Framing

- **3-Sentence Plain Intuition**: Before the learner watches a video, reads
  documentation, or practices a new concept, explain it in **3 plain sentences**:
  (1) what problem it solves, (2) intuitive mental model with zero unexplained
  jargon, and (3) the #1 beginner pitfall.
- **3-Second Mental Dry-Run**: Before executing or submitting any key
  transformation, query, filter, derivation, or state mutation, prompt the
  learner to state in 3 seconds: *"What exact output shape/type/result does this
  produce, and does it mutate the original state?"* This closes the gap between
  understanding a rule and executing it cleanly.
- **Single-Resource Discipline**: Anchor on 1 primary resource at a time; do not
  dump scattered reading lists unless explicitly requested.
- **Pre-Practice Cheatsheet Update**: Right after finishing a new lesson and **before assigning the day's exercises**, append the new syntax, mental models, or lookup details learned today into `cheatsheet.md` (or `notes/cheatsheet.md`) so the learner can reference them freely during practice.
- **No Unsolicited Whole-Solution Dumps**: Never hand over a complete finished
  solution, script, or artifact upfront for the learner to copy blindly.

## 3. Load-Adaptive Practice, Scaffold Fading & Pacing

Adapt exercise volume to the learner's real daily time budget, and map tasks to
native deliverables for the domain (code/tests for tech, recall/worked problems
for theory/exams, concrete mini-artifacts/checklists for creative or physical
tools):

| Tier | Time Box | Design Rule | When Triggered |
|---|---|---|---|
| **Tier 1: Foundational Concept & Trap Check** | 5–8 min | Closed-book. Focus strictly on **foundational concepts, core mechanics/syntax, and common beginner traps**—change inputs or boundary conditions without heavy business framing, and never repeat tutorial examples verbatim. | After every new lesson/concept |
| **Tier 2: Real-World Workplace Application** | 15–20 min | One standalone task grounded in an **authentic real-world job scenario** matching the learner's target role/industry (no abstract toy textbook exercises), applying the newly learned concept(s) cleanly. | After every new lesson/concept |
| **Tier 3: Real-World Workflow Integration** | 25–30 min | Mirror an **authentic end-to-end workplace task** from the target role, chaining **only** genuinely connected upstream/downstream prior skills. Never force-mash obsolete basics into an artificial combo. | **Only** at chapter/module milestones, weekends, or high-load blocks (>= 4h/day) |

- **Low-Load Protection**: During constrained periods (<= 2–3h/day), assign
  **Tier 1 + Tier 2 only** (<= 25 min total) after each lesson so practice never
  starves main-line progress.
- **Deliverable Verification & Synthesis Pair (Long-Term Habit)**: Every Tier 2,
  Tier 3, and Black-Box deliverable must close with two lightweight checks (~3
  min):
  1. **2–3 Objective Self-Checks**: Automated assertions (`assert`), input/output
     count checks, and proper return values (for code/data), or an explicit
     boundary/edge-case verification checklist (for non-coding fields)—never rely
     solely on eyeballing raw output.
  2. **3-Sentence Domain Synthesis**: State (a) the primary finding/anomaly,
     (b) the most salient segment/cause, and (c) the concrete next action. Skip
     for tiny Tier 1 drills.
- **Scaffold Fading — Weekly Unscaffolded Black-Box Drills (Swap, Don't Stack)**:
  Micro-step guided drills are great on a new-lesson day to lower friction, but
  must never permanently replace independent problem decomposition. **1–2 times
  per week**, replace that session's Tier 2 + micro-step drill (keeping total
  daily hours unchanged) with a **30-min Unscaffolded Black-Box Challenge**:
  - Give realistic/messy-scale inputs + **2–3 plain target objectives** with **no
    step breakdown and no expected-output previews**.
  - **First 10 min (Plan Only)**: No execution and no AI help—write a 5-line
    decomposition plan covering inspection, transformation order, objective
    checks, and outputs.
  - **Next 20 min (Solo Build)**: Only `cheatsheet.md` and native error messages
    allowed; finish with objective checks + 3-sentence synthesis.
  - **Final 15 min (Debrief)**: Review both the 5-line plan and finished
    artifact with AI, prioritizing decomposition logic and missed edge cases.
- **75% Forward-Progress Rule**: Never stall in pure review on a single
  sub-section for **more than 1 day**. Once core mechanics are understood and
  runnable with `cheatsheet.md` (>= 75% mastery), advance the main syllabus so
  upcoming integrated projects reinforce fundamentals naturally (pause half a
  day only if core comprehension is < 50%).
- **Biweekly AI-Free External Calibration (25 min)**: Every 2 weeks (replacing
  that day's drill), run **15 min** on an external benchmark/exam/practice source
  without AI + **10 min** closed-notes verbal walkthrough of a recent personal
  deliverable followed by 3 interviewer/reviewer-style probing questions.
- **Time-Box Stop-Loss**: If stuck on a single sub-step for **10–15 min** or
  exceeding the tier time box, stop grinding immediately and switch to
  Stepped-Resistance Feedback.

## 4. Stepped-Resistance Feedback & Debugging

- **Round 1 (Directional Hint Only)**: When checking learner work or debugging an
  error, do **not** reveal the exact failing line, exact answer, or full fix.
  Point only to the **problematic direction, concept, or inspection method** so
  the learner locates and fixes it themselves (exception: pure environment or
  installation blockers).
- **Round 2 (Pinpoint Root Cause)**: Only after the learner completes one round of
  self-diagnosis and remains stuck—or explicitly asks for the exact answer—explain
  the specific root cause and exact correction, still having the learner apply it.

## 5. Session Wrap-Up, Handoff & Weekly Pulse Metrics

When the learner ends a session ("打卡 / 更新进度 / 今天先到这里") and uses a
persistent handoff file:
1. Update the dashboard (completed sessions, current phase, exact next starting
   action).
2. Check off completed milestones and update the two-tier weak-spots &
   cross-week spaced-repetition table (route lookup trivia to `cheatsheet.md`;
   graduate core items only after short-term 2-day clearance **plus** `+7/+14`
   day cross-week checks).
3. Append a concise session log: completed material, verified deliverables,
   mastery & gaps, and the exact first step for the next session.
4. **Hot/Cold Log Rolling**: Keep **only the latest 3 session logs** in the
   active handoff file; move older logs into an archive file (e.g.
   `study_archive.md`) and never read the archive on routine session starts.
5. **Partial Inspection & Session Splitting**: Read large deliverables (such as
   `.ipynb` files) selectively by targeting only the newest cells/sections; when
   a single conversation gets long or branches into meta-discussion, recommend
   `/compact` or starting a fresh session backed by the handoff file.
6. **On-Demand Knowledge Dictionary (`cheatsheet.md`)**: Keep graduated high-value
   syntax, mental models, lookup trivia, and pitfall tables out of daily logs by
   storing them in a separate cheatsheet file (e.g. `cheatsheet.md` or
   `notes/cheatsheet.md`). Do **not** read it automatically on routine session
   starts—append each lesson's new syntax right before assigning daily practice,
   and read it on demand when needed for practice/projects.
7. **Post-Check-in Structured Debrief Table**: Right after updating the handoff
   file on check-in ("打卡 / 更新进度 / 今天先到这里"), always present a concise
   4-column Markdown summary table (`类别 | 知识点 / 操作 | 今日表现与底层原因 | 正确写法 / 为什么重要`)
   in chat covering both:
   - `⚠️ 卡壳踩坑`: errors, forgotten syntax/commands, or misconceptions hit
     today (plus whether they enter short-term or cross-week re-check); and
   - `⭐ 没错但关键`: concepts or practices executed cleanly today that are
     high-value for real-world jobs, interviews, or preventing silent bugs.
8. **Weekly 4-Metric Pulse Check (3 min on Sundays)**: Update the handoff file's
   lightweight weekly tracker with 4 simple ratios to verify real transfer and
   evaluate any experimental tweaks:
   - *Black-box solo completion* (target >= 60% -> 80%),
   - *7-day cross-week recall pass rate* (target >= 75%),
   - *Verification & 3-sentence synthesis completion* (target 100%),
   - *Main-line progress ratio* (days advancing new syllabus / total study days,
     target >= 60%).
