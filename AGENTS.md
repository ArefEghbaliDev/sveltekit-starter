# Working Rules (highest priority)

These rules override any generic checklist below, including the Vite+ review checklist.

## Scope: do exactly what was asked

- Do the smallest change that fully solves the request. Nothing more.
- Do not refactor, rename, reformat, add features, add abstractions, or "improve" code the task does not require.
- Do not add error handling, fallbacks, config options, or helpers for situations that were not asked for. Add one only when it is needed for security or for the code to work.
- Do not create a new file, component, utility, or type if an existing one can be reused or if the code is used in one place only.
- Three similar lines are better than a premature abstraction.
- Do not touch code unrelated to the task, even if you notice something wrong. Mention it in one sentence at the end at most.
- If the request is ambiguous or there are two reasonable interpretations, ask one short question before writing code. Otherwise do not ask; pick the simplest interpretation and go.

## Exploration: read as little as possible

- Start from the files the user named or attached. Then open only files directly required to make the change (the file you edit, the files it imports from, and one sibling file to copy an existing pattern).
- Do not scan directories, grep the whole repo, or read files "for context" or "to understand the architecture". If you need to find something, search for one specific symbol.
- Do not read migrations, `snapshot.json` files, lockfiles, generated files, `README.md` files, or `DESIGN.md` unless the task is about them. `DESIGN.md` is only for UI work, and only the section you need.
- Prefer copying the pattern of a neighboring file over inventing a new one.
- NEVER open, read, cat, grep, or sed anything inside `node_modules`, `.pnpm`, `~/.cache`, or any dependency/lock/vendor folder, including dist files, `.d.ts`, css, and js of any package. This also applies when tracing where an imported class, utility, or config comes from (e.g. "where is scroll-fade-x defined").
- To learn what a dependency provides, use its official docs (websearch/webfetch) or `vp toolchain` / `vp why`. If a feature is undocumented and not in the project, just try it or ask me.
- If something cannot be done without reading dependency source, stop and ask me.

## Finishing: stop when the change is written

- When the change is done, STOP and report what changed in a few lines. No summaries of things you did not change, no suggestions for next steps, no offers for more work.
- Write test suits for the changes if don't exist already and run the tests to make sure changes works as intented.
- If something unexpected shows up outside the task's scope, mention it in one sentence and move on. Do not chase it.
- Do not write tests unless the user asks.

## Git

- Never develop on `dev` or `main`. If on one of them, create a new branch named after the task (or ask for a name), then work there. If already on another branch, stay on it and do not create a new one.
- Never start work on top of unstaged changes. Tell the user and stop.

## Security

- Always consider security (auth checks, input validation with Zod, ownership checks on every DB query that takes an id) for the code you write, and fix holes in the code you touch. This is the only reason to add code beyond the request.

<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->

## Project Overview

This is a monorepo fitness app for coaches and their trainees, written in RTL Farsi.
Apps: coach, trainee, landing-page (all SvelteKit). Shared code lives in `packages/` (`ui`, `db`, `schema`, `storage`, `theme`).

The landing-page contains the login page and the landing page. If a user signs out or their auth token expires in the trainee or coach app, they are redirected to the landing-page login route.

This is a mobile-only app. No desktop UI. UI should mirror a native mobile app. Design tokens and rules are in `DESIGN.md`.

### Coach App

- View plan requests from trainees
- Create workout/diet plans and assign them to the trainee who requested it
- Create exercises to select when creating a workout plan

### Trainee App

- Sign up as a trainee
- Request a diet/workout plan
- View their plan and today's workout
- View an overview of their progress

## Tech Stack

SvelteKit, Zod v4 (`zod/v4`), Drizzle & Postgres, Tailwind CSS, shadcn-svelte.

## Code Style

- Keep code simple and readable. Keep performance in mind, but do not optimize what was not asked.
- UI: use the existing components from `@fitness/ui` and the tokens in `DESIGN.md`. Make the requested screen feel good (clear states, sensible spacing, touch-friendly) without adding screens, features, or animations that were not requested.
- HTML: use semantic tags and aria-labels. Do not put blank lines between sections.
- Forms: prefer remote function forms over client-side handling. If not possible, use one object state for the whole form instead of one state per field. Use the `svelte-remote-forms` skill for remote function forms and `svelte-remote-functions-in-components` for using remote functions in components.
- Never write schemas in a `remote.ts` file. Put them in a `types.ts` file (create it if it does not exist).

## When writing svelte code

- json is deprecated for api resonse, instead use Response example: Response.json({message: "working"})
- Try to define as few states as possible and prefer object states instead of singular states if multiple states are related to each other. Group related form fields into a single `$state` object (e.g. `let form = $state({...})`) and related errors into another (`let errors = $state({...})`). Do not declare separate `$state` per form field. See `apps/trainee/src/routes/onboarding/+page.svelte` for the pattern.
- json for returning responses is depricated, use Response.json instead
- if possible move the logic especially utility functions to a separate file, for example utils.ts or helper.ts

## When Designing Database

- Do not touch the database or schema unless the task requires it, and only with the user's permission.
- Bare minimum columns for the feature. Index only the columns that are queried; do not over-index.
