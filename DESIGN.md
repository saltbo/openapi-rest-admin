---
version: alpha
name: OpenAPI REST Admin
description: A control room for the records of any API, with a dark frame around a bright working area.
colors:
  background: "#ffffff"
  foreground: "#14171c"
  primary: "#ffcf1a"
  on-primary: "#14171c"
  secondary: "#e9ebee"
  muted: "#f3f4f6"
  muted-foreground: "#565f6a"
  accent: "#fff3bf"
  accent-foreground: "#14171c"
  destructive: "#b3261e"
  border: "#dde0e4"
  input: "#838b94"
  ring: "#14171c"
  follow: "#a37800"
  sidebar: "#14171c"
  mark-1: "#2f6fb5"
  mark-2: "#8a4fb0"
  mark-3: "#0f7f78"
  mark-4: "#a3541a"
  mark-5: "#5b6673"
  dark-background: "#181c21"
  dark-foreground: "#eceff2"
  dark-primary: "#ffcf1a"
  dark-on-primary: "#14171c"
  dark-secondary: "#2d343c"
  dark-muted: "#21262d"
  dark-muted-foreground: "#a3adb8"
  dark-accent: "#403814"
  dark-accent-foreground: "#fff3bf"
  dark-destructive: "#ff8a80"
  dark-border: "#323941"
  dark-input: "#74808c"
  dark-ring: "#ffcf1a"
  dark-follow: "#ffcf1a"
  dark-sidebar: "#0b0d10"
  dark-mark-1: "#7fb2ee"
  dark-mark-2: "#c79be8"
  dark-mark-3: "#5cc7be"
  dark-mark-4: "#e0a070"
  dark-mark-5: "#a9b4c0"
  popover-dark: "#22272e"
  frame-foreground: "#f1f3f5"
  frame-secondary: "#2b313a"
  frame-muted: "#262c34"
  frame-muted-foreground: "#a3adb8"
  frame-border: "#2b313a"
  frame-input: "#6b7682"
  frame-follow: "#ffcf1a"
  frame-destructive: "#ff8a80"
  tile-1: "#2f5d8c"
  tile-2: "#7a4b8f"
  tile-3: "#1f6e66"
  tile-4: "#8a4b2a"
  tile-5: "#54611f"
  tile-6: "#8c3b5b"
typography:
  title:
    fontFamily: system-ui
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.025em
  section:
    fontFamily: system-ui
    fontSize: 15px
    fontWeight: 600
    lineHeight: 22px
  body:
    fontFamily: system-ui
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
  label:
    fontFamily: system-ui
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
  column:
    fontFamily: system-ui
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
  identifier:
    fontFamily: ui-monospace
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
rounded:
  sm: 2px
  md: 2px
  lg: 3px
  xl: 4px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
components:
  page:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
  page-dark:
    backgroundColor: "{colors.dark-background}"
    textColor: "{colors.dark-foreground}"
  frame:
    backgroundColor: "{colors.sidebar}"
    textColor: "{colors.frame-foreground}"
    width: 240px
  frame-dark:
    backgroundColor: "{colors.dark-sidebar}"
    textColor: "{colors.frame-foreground}"
  navigation-current:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    height: 28px
  navigation-current-dark:
    backgroundColor: "{colors.dark-background}"
    textColor: "{colors.dark-foreground}"
  row:
    backgroundColor: "{colors.background}"
    height: 32px
  row-selected:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-foreground}"
  row-selected-dark:
    backgroundColor: "{colors.dark-accent}"
    textColor: "{colors.dark-accent-foreground}"
  column-head:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.muted-foreground}"
    typography: "{typography.column}"
    height: 32px
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    height: 32px
  button-destructive:
    backgroundColor: "{colors.background}"
    textColor: "{colors.destructive}"
    rounded: "{rounded.lg}"
    height: 32px
  button-destructive-dark:
    backgroundColor: "{colors.dark-background}"
    textColor: "{colors.dark-destructive}"
---

# Design

## Overview

The admin is an instrument for someone who works with records all day. The records get the whole working area, and everything that leads to them stands in a dark frame around it, in both themes. A person reads down a column, opens a row beside the list, and walks on without losing the place.

It looks precise because things line up and carry little ornament. Nothing in it imitates a terminal: no invented code, no scan lines, no green on black.

## Colors

One signal yellow marks what can be done and where a person is: the filled button, the selected row, the line under a link, and in the dark frame and theme the focus ring. Yellow on white cannot carry text, so text on it is ink, and a link is ink with a yellow line under it, darkened to `follow` in the light theme.

The frame has its own values, prefixed `frame-`, and is darker than the page in the dark theme as well. The current entry of the navigation has the color of the working area and touches it, so that the two read as one piece.

`muted-foreground` carries field names, addresses, and hints. `border` separates and carries no meaning. `input` is darker, because the edge of a field shows that it can be filled in. Red is kept for deleting and for failures.

The five `mark` colors belong to states and the six `tile` colors to services. Which one a value or a name gets follows from its text or its place in the enumeration, so it is the same on every page. None of them means good or bad, because the document does not say which a state is.

The theme follows the system until a person chooses one.

## Typography

The typeface is the system's own. A bundled one would be blocked by the content security policy of many hosts, and its Chinese glyphs would outweigh the admin. Text is 13px, and rank comes from weight and from `muted-foreground` before it comes from size.

Monospace means that a value is an identifier or an address, so it is used for nothing else but code. Numbers have equal widths everywhere and stand at the right edge of their column.

## Layout

The width of the admin decides, not that of the window, since a host may give it only a part of the page. The frame is a rail on the left of a wide admin, with the services at its top and the server, session, and preferences at its foot. In a narrow one it is a bar at the top, and the navigation opens from it.

A list fills the working area to its edges. The header row and the first column stay while the rest scrolls, and columns that do not fit are reached by scrolling sideways. The number of records and the pages stand in a bar at the bottom.

The inspector takes the right part of a working area of at least 900px. In a narrower one a row opens the page of its record. The address holds which record is open: opening one adds a step to the history and walking replaces it, so the back button closes the inspector.

A record starts with its readings, a band with its states, times, and switches. Long text follows, then the other fields, then groups that can be closed. Fields without a value are counted in one closed line. Related resources stand beside the record when there is room, and below it otherwise.

## Elevation & Depth

Pages are flat and lines separate their parts. Menus, panels, and dialogs lie over the page and have a shadow, and in the dark theme also a lighter surface. The inspector has none, since it is a part of the page.

## Shapes

Corners are nearly square: 2px for entries and small controls, 3px for buttons and fields, 4px for dialogs. A heavy line in the color of text opens a section, where another design would draw a box.

The mark of the product is a dark frame with the yellow working area inside it. A service is marked by two letters of its name on a tile. No vendor's logo appears, because names belong to their owners and the admin asks nothing of other hosts.

## Components

Components are those of shadcn/ui, as installed. A difference is made where a component is used, or through a token.

- **State**: a small shape before the text. Shape and color vary together, so either alone tells two states apart. A switch is a full or an empty square with its word.
- **Time**: `2026-12-23 09:41` in the time zone of the reader, with the time of day in grey and the original value in the tooltip. Times line up and sort by eye.
- **Address**: a link with a thin grey line in a list, where a column of yellow lines would drown the rest, and with the yellow line elsewhere. In a list addresses come after all other columns.
- **List inside a record**: a small table when its items are alike and have at most ten values, and numbered items otherwise.
- **Map of resources**: the first page of a service shows for each resource what the API can do with it, as five icons in fixed places with a legend, so that a gap is as visible as an icon.
- **Form**: names stand beside the fields when there is room. Required fields come under a heading of their own. A hint is one line until its field has the focus or the pointer. An optional group that is not filled in is one row with a button.
- **Buttons**: the one that creates, edits, or sends is filled. Actions of the API are outlined, and deleting is red text on a red tint.
- **Source of the data**: a quiet bar in the color of the frame, with stripes for simulated data and a full square for a real API.

## Do's and Don'ts

- Do use a token for every color, so that both themes follow.
- Do check a change at phone width, in both themes, and in both languages.
- Don't use yellow for decoration, or for text on a light surface.
- Don't tell a state by color alone.
- Don't frame what a line can separate.
