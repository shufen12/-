---
name: ai-study-tracker
description: >-
  Manages cross-session continuity for the user's 2027 data/AD-data career
  transition study plan stored in C:\Users\ShuFen\学习初级数据. Use whenever
  the user says "开始 Day X", "继续学习", "今天学什么", "学习打卡", "更新进度",
  "复习前几天", or asks for tutoring/debugging on their Python, Git, Linux,
  Pandas, Matplotlib, SQL, Streamlit, or nuScenes study plan.
---

# AI Data Career Study Tracker (Cross-Session Continuity)

This skill ensures every new conversation seamlessly picks up the user's exact
learning progress from previous days without losing context, weak spots, or code
locations.

## Source-of-Truth Files

- **Study workspace root**: `C:\Users\ShuFen\学习初级数据`
- **Live progress & handoff log**: `C:\Users\ShuFen\学习初级数据\AI学习进度与跨会话交接.md`
- **Master study plan**: `C:\Users\ShuFen\学习初级数据\转行AI数据岗-零基础重构规划书.md`

## Mandatory Workflow

### 1. On Session Start (Before Teaching Anything New)
1. **Read** `C:\Users\ShuFen\学习初级数据\AI学习进度与跨会话交接.md` first using `read_file`.
2. If you need exact video recommendations, schedule milestones, or stop-loss rules, also read the relevant section of `C:\Users\ShuFen\学习初级数据\转行AI数据岗-零基础重构规划书.md`.
3. **Never re-interrogate the user's background or rewrite the master schedule/resources** unless they explicitly ask to change it.
4. **2-Minute Plain-Text Retrieval Check + Cross-Week Review**: Briefly recap the last 1–2 days and Section 4 (**Two-Tier Memory & Cross-Week Retention Table**, covering Linux + Pandas/SQL core mental models, capped at <= 15 items on a `+1/+3/+7/+14` cadence; low-frequency parameters live in `notes/cheatsheet.md` for open lookup). Ask **2 quick closed-book questions** in **plain text** (no multiple-choice cards) before starting today's new topic.

### 2. During Tutoring / Practice (2026-11-30 Upgraded Protocol)
- **3-Sentence Plain Intuition + 3-Second Type Dry-Run**: Explain every new concept in **3 plain-Chinese sentences** (zero unnecessary jargon; never assume Excel pivot, CLI, SQL, or deep vehicle-engineering knowledge). Before running filtering, slicing, or table-mutation statements, prompt a **3-second mental dry-run** (*"What type does the right side return—`DataFrame` or boolean `Series`? Did the original table mutate?"*).
- **Pre-Practice Cheatsheet Update**: Right after the learner finishes a new lesson and **before assigning the day's exercises**, append today's newly learned syntax and pitfalls into `notes/cheatsheet.md` so they can look them up directly while practicing.
- **Single-Resource Discipline**: Stick strictly to the designated free Chinese video/website resource in the master plan.
- **Stepped-Resistance Debugging + Stop-Loss**: Round 1 gives only the problem direction and debugging method (e.g., `print(...)`/traceback keywords) without revealing the exact failing line; Round 2 pinpoints the exact line and root cause only after one self-debug pass (or explicit request). Never dump whole copy-paste files. Enforce a 10–15 min single-step stop-loss.
- **Script Verification & Synthesis Pair (Long-Term Habit)**: All Tier 2, Tier 3, and Black-Box scripts must end with (1) **2–3 objective checks** (`assert` uniqueness/non-null or before/after row counts, with helper functions properly `return`ing results instead of only `print`ing) and (2) **3-sentence business conclusion comments** (key anomaly, standout segment/scenario, next diagnostic action). Skip for tiny Tier 1 syntax checks.
- **Scaffold Fading (Swap, Don't Stack Total Hours)**:
  - *Regular new-lesson days (4 days/week)*: Keep micro-step A-group drills scoped to **15–20 min** covering today's new skill + 1 recurring pitfall (skip mastered patterns).
  - *Black-box transfer days (1–2 days/week, replacing Tier 2 + micro-step drill)*: Provide a **200–2,000-row realistic dirty CSV** + **3 plain-Chinese business questions** with **no pre-split steps and no expected output previews**. Enforce 3 phases: **10 min planning** (write a 5-line Chinese plan at top of file, no coding, no AI hints) → **20 min solo execution** (only `notes/cheatsheet.md` + terminal errors allowed; include `assert` + 3-sentence conclusions; stop-loss at 15 min on one blocker) → **15 min AI debrief** focused on decomposition order and missed edge cases.
- **75% Forward-Progress Rule & Biweekly AI-Free Calibration**: Cap pure review stalls on a single sub-section to **at most 1 day**; once core logic is understood and runnable with `cheatsheet` (>= 75%), advance to main-line lessons so later multi-table/SQL/project tasks reinforce earlier syntax naturally (pause half a day only if core comprehension is < 50%). Every 2 weeks (Sunday, replacing that day's drill), run a **25-min AI-free external calibration**: 15 min external problem(s) (`pandas_exercises`/public vehicle CSV at M5 end, Nowcoder/LeetCode SQL from M6+) + 10 min closed-notes verbal walkthrough of a recent script with 3 interviewer-style follow-up questions.

### 3. On Session End / Check-in ("打卡" / "更新进度" / "今天先到这里")
Immediately update `C:\Users\ShuFen\学习初级数据\AI学习进度与跨会话交接.md` using `edit_file`:
1. Update `最后更新时间` and **Section 2 (当前进度仪表盘)** (`累计已完成学习天数`, `下一次对话的精确起点`, `GitHub 仓库 URL`, `已累计刷 SQL 题数`, etc.).
2. Check off any completed items (`[ ]` → `[x]`) in **Section 3 (全程里程碑勾选清单)**.
3. Update **Section 4 (记忆二分、遗留薄弱点与跨周间隔复测表)**: route low-frequency parameter slips to `notes/cheatsheet.md`; schedule core structural pitfalls for short-term 2-day clearance followed by `+7` and `+14` day cross-week re-checks before graduating.
4. Append a new `### Day X (YYYY-MM-DD)` entry in **Section 5 (每日学习打卡日志)** (keeping only the latest 3 days hot and archiving older logs to `notes/study_archive.md`). On Sundays, spend 3 minutes updating **Section 6 (周度 4 项效果跟踪指标)**.
5. Confirm to the user that the progress file has been updated so the next conversation can resume seamlessly, and append a 4-column **Post-Check-in Debrief Table** (`类别 | 知识点 / 操作 | 今日表现与底层原因 | 正确写法 / 为什么重要`) distinguishing `⚠️ 卡壳踩坑` (including cross-week re-check status) and `⭐ 没错但关键` (correct but high-value workplace/interview points).
