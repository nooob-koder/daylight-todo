---
name: Sunshine
description: An adaptive calm task planner for fast capture and reminders.
colors:
  primary: "#477a61"
  primary-deep: "#315e49"
  ocean: "#39739a"
  plum: "#80629a"
  clay: "#b46e4f"
  rose: "#c75d78"
  amber: "#ba842e"
  teal: "#27897f"
  light-surface: "#ffffff"
  dark-surface: "#000000"
  light-ink: "#17231f"
  dark-ink: "#f4f4f4"
typography:
  display:
    fontFamily: "Manrope, sans-serif"
    fontSize: "31px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-1.1px"
  body:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  control: "7px"
  card: "14px"
  drawer: "18px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  primary-button:
    backgroundColor: "{colors.primary}"
    textColor: "#ffffff"
    rounded: "{rounded.control}"
    padding: "11px 15px"
  task-row:
    backgroundColor: "{colors.light-surface}"
    textColor: "{colors.light-ink}"
    rounded: "0px"
    padding: "10px 12px"
  popup:
    backgroundColor: "{colors.light-surface}"
    textColor: "{colors.light-ink}"
    rounded: "{rounded.card}"
    padding: "28px 24px"
---

# Design System: Sunshine

## Overview

**Creative North Star: “Adaptive Calm”**

Sunshine is a personal task space. Its interface should feel calm and direct in both light and AMOLED dark mode. Clear hierarchy, breathing room, and useful task details do the work; the selected accent and supplied logo carry the product’s personality.

Task capture and everyday task handling stay quiet and quick. Popups can have a more expressive, deliberate entrance and exit, while repeated task rows and controls remain restrained. Preserve the user-provided app icon exactly as supplied. Do not redraw, reinterpret, or replace it.

**Key Characteristics:**
- Calm and spacious, with useful information easy to scan.
- Adaptive light and true-black dark themes.
- Accent color is the main flexible expression of the interface.
- Purposeful popup motion; restrained routine interactions.

## Colors

The palette pairs neutral surfaces with one user-selected accent. The eight choices are Sage, Ocean, Plum, Clay, Rose, Amber, Teal, and White. In dark mode the canvas and primary surfaces are AMOLED black; use neutral borders and text without a green cast.

### Primary
- **Sage** (#477a61): Default accent for primary actions and selected controls.
- **Sage Deep** (#315e49): Default pressed or high-emphasis action color.
- **Ocean** (#39739a), **Plum** (#80629a), and **Clay** (#b46e4f): Alternate accents.
- **Rose** (#c75d78), **Amber** (#ba842e), and **Teal** (#27897f): Alternate accents.
- **White** (#6a6a6a in light mode; #ffffff in dark mode): Neutral accent choice.

### Neutral
- **Paper** (#ffffff): Light theme background and surfaces.
- **AMOLED Black** (#000000): Dark theme background and surfaces.
- **Forest Ink** (#17231f): Light theme text.
- **Soft White** (#f4f4f4): Dark theme text.

**The One Accent Rule.** Use the selected accent for emphasis and active states. Keep Important, General, and Completed identifiers in their established red, yellow, and green roles.

## Typography

**Display / Body Fonts:** Manrope for headings and DM Sans for body text and controls. Both are loaded from Google Fonts, with sans-serif fallbacks. Manrope gives headings a compact, friendly shape; DM Sans keeps task details readable.

### Hierarchy
- **Display** (Manrope, 31px, 600, 1.25 line-height, -1.1px tracking): Main greeting and page-level emphasis.
- **Title** (Manrope, 17px, 600): Task-section headings.
- **Body** (DM Sans, 14px, 400): Task names, settings, and standard content.
- **Meta** (DM Sans, 11–12px): Dates, times, categories, and supporting details.
- **Micro-label** (9px, uppercase, tracked): Existing decorative overlines only; do not use this size for interactive or important content in new work.

Functional labels and task metadata should remain at least 11px; supporting prose should remain at least 12px. Muted text must retain readable contrast in both themes. Accent-colored text on tinted surfaces uses a contrast-safe shade derived from the selected accent; the title and supplied logo keep the selected accent artwork.

## Layout

Desktop uses a 248px navigation sidebar and centered content capped at 970px. Mobile uses a compact top bar, a bottom section bar, and a single-column task list. The current layout switches at 900px CSS viewport width; keep both modes functional under zoom, split-screen, and installed-app display sizes.

The settings drawer is capped at 360px or viewport width minus 28px, with its own footer. Popups fit within the viewport and scroll internally when content is tall. Keep task rows compact and create more separation between groups.

## Elevation & Depth

Use mostly flat surfaces, with borders to separate task rows and preference groups. Reserve soft shadow for dialogs and overlays. The light surface shadow is 0 18px 60px rgba(24,42,33,.13); dark surfaces stay flat against black.

## Shapes

Controls use compact rounded corners (about 6–8px). Dialogs use a 14px radius; the drawer uses an 18px radius on its exposed edge. Task rows remain square and use a fine divider. Avoid decorative side bars and nested cards.

## Components

### Primary actions
Use the selected accent with high-contrast text, compact padding, and a 7px radius. Keep labels explicit. Hover, pressed, focus-visible, disabled, and loading states must remain distinguishable in both themes.

### Task rows
Present task details first, then the category icon, then the completion control on desktop. On mobile, preserve content order while using the established swipe gestures. Keep importance colors semantic rather than recoloring them with the user accent.

### Inputs
Use a neutral surface, fine border, and an obvious focus ring in the selected accent. The task title field is the primary capture point; keep voice entry adjacent to it.

### Navigation
Desktop navigation lives in the left sidebar; mobile navigation stays at the bottom. The hamburger opens a partial-width pane. Keep profile identity at the top, Settings, Appearance, and Snooze as separate popup launchers, background reminders in the pane, and Sign out at the bottom.

### Popups
Use a centered, viewport-safe surface with protected focus and an obvious close action. Entrances and exits can be more expressive than routine task motion, but remain smooth, interruptible, and respectful of reduced-motion preferences.

## Do's and Don'ts

### Do:
- **Do** preserve the exact supplied Sunshine app icon.
- **Do** apply the selected accent to the title and app mark while retaining the chosen icon artwork.
- **Do** keep dark theme backgrounds black and neutral rather than green-tinted.
- **Do** keep functional text comfortably readable, especially on mobile.
- **Do** let task importance colors retain their red, yellow, and green meanings.
- **Do** keep popup motion more expressive than routine task interactions.

### Don't:
- **Don't** redraw or reinterpret the supplied logo or app icon.
- **Don't** introduce green-tinted neutral surfaces in dark mode.
- **Don't** recolor semantic task markers to the current accent.
- **Don't** use sub-11px text for controls or important content.
- **Don't** add decorative motion to every task row or navigation action.
