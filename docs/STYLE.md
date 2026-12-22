# STYLE.md: the library's styling contract

This library renders text on an editor surface. It does not own a design system, and it does not ship one. This document defines what the component styles, what the consumer styles, and the one hard rule (fixed-width font) the library enforces itself.

## 1. Peer-Consumer Theming (CRITICAL)

**The library never hardcodes application colors, fonts, or spacing.** The consuming app owns its design system; this component renders inside it, invisible until asked.

- The component accepts style through explicit props/tokens (a `theme` or `styles` prop), typed in `src/tokens.ts`. Every visual decision the consumer can make is a named token: surface background, text color, cursor/selection accent, marker decoration color.
- Zero hardcoded hex values, font families, or pixel paddings in `src/`. The only permitted literal is inside the token module defining the _fallback_ theme, and the fallback is deliberately neutral (transparent surfaces, inherit-text conventions) so an unthemed embed never clashes with a host.
- Never reach for platform defaults that carry an opinion: no themed UI kits, no bundled fonts, no shadow/elevation choices. If a consumer wants elevation, they wrap the component.
- Adding a new visual knob means adding a token, typed and documented, with a neutral fallback. Adding a hardcoded value to make one example look nice is banned: the example app demonstrates theming, it does not define it.

**Why:** this is a peer dependency of someone else's design system, not a replacement for one. A component that paints its own brand is a component consumers fight.

## 2. Fixed-Width Font Requirement (CRITICAL)

**The editor surface MUST render in a fixed-width (monospace) font.** This is not a style preference; it is a correctness guarantee, and the component enforces it rather than trusting the theme.

**Why:** the component's editing buffer is PLAIN TEXT + bold/italic style ranges (the markdown conversion happens only at the load/save boundary; the spike measured the alternative, transparent raw-markdown ink, as structurally broken: invisible backspace corruption, phantom caret stops, raw markdown leaking to the clipboard). The overlay paints styled runs over the plain text, and its alignment depends on a strict invariant: **column position on screen equals plain-buffer offset**. With a fixed-width font, every glyph occupies the same advance width, so rendered column N maps to buffer offset N. Proportional fonts break this: screen position decouples from offset, and selection ranges drift from the styled runs they intersect.

Practical rules:

- The component applies a monospace font stack as its base text style; a consumer theme may swap _which_ monospace font, never _whether_ the font is monospace. The component ships a dev-mode assertion (bold cell width equals regular cell width; the family is actually monospace) because overlay alignment silently depends on it: on some Android versions, mono fonts BY NAME fall back to proportional system fonts.
- Line height and font size are consumer tokens, but they must apply uniformly to the whole surface: no per-segment size changes that alter advance width. BOLD/ITALIC are rendered as weight/slant on the same monospace metrics (measured weight-equal on iOS, Android and web for the generic monospace stack).
- The editor surface shows NO markdown syntax: markers never render. Do not add features that visually collapse or expand buffer text (folding, hidden characters); the plain buffer is the whole truth of what is on screen.

## 3. Spacing and Typography Humility

The library renders text only. It has no layout opinions beyond the editor surface.

- The component sizes itself to its content and fills the width its consumer gives it. No margins around the surface, no page-level padding, no assumed screen geometry. Layout, scroll, safe areas, and positioning belong to the host app.
- No typography scale: the consumer passes a base font size and line height; the library derives internal line metrics from those tokens and never invents display/heading/caption tiers. The markdown vocabulary here (BOLD/ITALIC/NORMAL) has no headings or block styles, so the surface is one uniform text style plus inline weight/slant.
- Internal spacing (cursor padding, decoration insets) uses small named constants in `src/tokens.ts`, not magic numbers scattered in components; these are editor-mechanics values, not design opinions.
- No animations, transitions, or motion by default. If a consumer wants a cursor blink or press feedback, that is their layer.
- Keep the accessibility contract: the editable surface exposes an accessible name/role and the component never strips consumer-provided accessibility props.

## 4. Checklist Before Done

- [ ] New visuals go through tokens in `src/tokens.ts`; zero hardcoded colors/fonts/paddings outside the neutral fallback definition
- [ ] The editor surface still enforces monospace rendering; no change can desync screen columns from string offsets
- [ ] No layout, animation, or typography-scale opinions added
- [ ] Fallback theme is neutral: an unthemed embed looks at home in any host
- [ ] Example app demonstrates theming with its own tokens, not library defaults
