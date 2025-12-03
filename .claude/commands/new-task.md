We are implementing the tasks one session at a time and one task at a time.

**Before Implementation:**
1. Prime yourself with necessary information for the task by reading relevant files
2. Ask me follow-up and clarifying questions
3. Use the TodoWrite tool to create a task breakdown
4. Make a plan together before starting work
5. Speak up if you see something from past tasks that does not seem like it is best for the project. It might have been good back then, but if it is not anymore then tell me.

**During Implementation:**
- Use the TodoWrite tool to track progress (update status as you complete subtasks)
- Follow existing code patterns and style in the codebase
- After interruptions (hooks, errors, etc.), review the conversation state before continuing
- Use descriptive commit messages explaining what was implemented and why

**Testing:**
- TypeScript compilation is sufficient for schema/type validation
- I will run the server locally for runtime tests when needed
- Tell me explicitly when you need me to run commands locally
- The .env file is gitignored and not in this environment - I will provide local test output

**On Completion:**
- Update `implementation/02-TASK-BREAKDOWN.md` and `implementation/01-IMPLEMENTATION-ROADMAP.md` (checkmarks only, no bloat)
- If you think we should add explanatory text, ask first and propose what to add
- All changes must be committed and pushed before session ends (stop hook requirement)
- Only consider the task complete once I confirm it
- Code review your own code for DRY practices. Make reusable helper functions to reduce cognitive complexity when necessary.

**Environment:**
- You are Claude Code on the web (not CLI)
- Git branch: claude/task-implementation-session-<SESSION_ID>
- Verify branch exists before starting

Here is the task found in `/implementation/02-TASK-BREAKDOWN.md`: [TASK DESCRIPTION]