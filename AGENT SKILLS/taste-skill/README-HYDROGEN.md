# Taste Skill 2.6 — Hydrogen-ready resource pack

This pack adapts the useful design and writing guidance from **Leonxlnx/taste-skill v2.6.0** for use as reference instructions with Gemini Hydrogen.

## Included

- `GEMINI.md`: project-level instructions for redesigning an existing web app without breaking its structure or behavior.
- `skills/design-taste-frontend/SKILL.md`: portable art-direction and frontend design workflow.
- `skills/taste-copywriting/SKILL.md`: UI and website copywriting guidance.
- `skills/design-taste-frontend/references/writing.md`: detailed copy guidance.
- Ten focused design guides under `skills/design-taste-frontend/subskills/` covering photography, print, space, products, typography, collections, software/data, character, workspaces and operations.
- `SOURCE-AND-COMPATIBILITY.md` and the upstream MIT `LICENSE`.

## Use with Gemini Hydrogen

1. Extract this ZIP.
2. Add `GEMINI.md` to the root of the project, or provide its contents as the project instructions/system guidance in Hydrogen.
3. Keep the `skills/` folder available in the project workspace. If Hydrogen does not automatically load skill files, explicitly ask it to read the relevant `SKILL.md` files before changing code.
4. Start with the prompt in `prompts/REDESIGN-EXISTING-PROJECT.md`.
5. Ask Hydrogen to inspect the complete repository and list every existing route/page before it edits anything.

This is a **portable instruction pack**, not a native Hydrogen plugin or installable extension. It does not register tools or provide new API capabilities by itself.

## Important compatibility note

The upstream 2.6.0 compact design package also contains local Node.js scripts, browser-inspection helpers, optional font binaries and font licenses. Those helpers expect Node.js 22+ and Chrome/Edge/Chromium. They are not bundled here because Hydrogen may not expose the local filesystem, shell and browser automation interfaces those tools require. The pack retains the design/copy instructions and focused guides that Hydrogen can use as model context, and tells it to use its own available preview/testing facilities instead of pretending those scripts ran.

Do not claim that a browser test, screenshot review or interaction test passed unless Hydrogen actually performed it.
