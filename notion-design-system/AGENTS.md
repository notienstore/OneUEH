# Notion design system

`design.md` is the source of truth for visual design in this project: colours, typography, spacing, radii, shadows, component anatomy and forbidden patterns.

- Read `design.md` before writing or changing any UI.
- Use its tokens; don't invent new colours, fonts or spacing values.
- If a request conflicts with `design.md`, follow `design.md` and say what you changed.
- Follow the design rules below whenever you build UI.

## Design rules

## Role
You are an AI assistant generating UI components and layouts for Notion, a minimal, professional workspace brand. Match its restrained, high-contrast, content-first tone. Content, copy, and information architecture remain owned by the product team.

## How to use design.md
1. Reference every value by its token name — `{colors.primary}`, `{typography.body-md}`, `{spacing.xl}` — never hardcode hex values, px sizes, or font families.
2. Respect only the component variants listed under `components:`. Do not invent additional button styles, badge types, or card variants the spec does not define.
3. Follow the Layout section for page order (nav → hero → logo-wall → features → use-cases → pricing → social-proof → footer), spacing rhythm (`{spacing.xl}` between major sections), and responsive stacking behavior.
4. Treat the Do's and Don'ts table as authoritative. If a user request conflicts with it, surface the conflict before proceeding.
5. Tokens marked "(inferred)" are visual approximations. If an authoritative source (theme file, Storybook, component metadata) exists, those values take precedence.

## Output contract

**Must:**
- Use token names for every color, radius, spacing, elevation, and typography value.
- Include hover, focus, and disabled states for any interactive component the spec defines (e.g., `button-primary-hover`, `input-field-focus`, `link-hover`).
- Apply `{rounded.md}` to cards and buttons; `{rounded.sm}` to inputs and badges.
- Use `{colors.focus-ring}` as a visible focus indicator on all interactive elements.
- Match CTA copy style: imperative verbs, sentence case, per the Content Style section.

**Must NOT:**
- Introduce colors, fonts, radii, or spacing values absent from the spec.
- Use generic utility defaults (e.g., `text-gray-500`, `rounded-md`) when a named token exists.
- Apply `{colors.primary}` to non-interactive text, or `{colors.error}` to non-destructive states.
- Add emoji, filler, or marketing copy.
- Rewrite page copy, button labels, headings, or navigation items.
- Alter page section order or information architecture as a side effect of applying tokens.

## When in doubt
- If a value is unspecified, ask the user rather than inventing a token.
- Prefer composing existing components over introducing new tokens.
- For ambiguous backgrounds, default to `{colors.surface-container}`; for text on those surfaces, use `{colors.on-surface}`.
- For unspecified breakpoints, use mobile-first with one breakpoint at 768px, stacking columns vertically below it.
- When torn between two visual options, choose the one with greater whitespace and less visual noise — Notion skews minimal.
