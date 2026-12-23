---
version: alpha
name: OpenAPI REST Admin
description: A compact workbench for the records of any API, one raised sheet in a quiet frame, light and dark.
colors:
  background: "#ffffff"
  foreground: "#14181d"
  primary: "#c23600"
  primary-hover: "#a32d00"
  on-primary: "#ffffff"
  secondary: "#e8ebee"
  muted: "#f4f6f7"
  muted-foreground: "#59626d"
  accent: "#fdeee6"
  accent-foreground: "#8f2a02"
  destructive: "#b01245"
  border: "#e1e5e9"
  input: "#7d8691"
  sidebar: "#e8ebee"
  popover: "#ffffff"
  tone-1: "#1d5cb8"
  tone-2: "#855400"
  tone-3: "#6a41bd"
  tone-4: "#0b6872"
  tone-5: "#9a2a77"
  tone-6: "#48525f"
  on-tone: "#ffffff"
  dark-background: "#16191d"
  dark-foreground: "#e8ebee"
  dark-primary: "#ff7a3d"
  dark-primary-hover: "#ff935f"
  dark-on-primary: "#200a00"
  dark-secondary: "#2a3037"
  dark-muted: "#1c2025"
  dark-muted-foreground: "#9aa4af"
  dark-accent: "#3a1c0e"
  dark-accent-foreground: "#ffc4a6"
  dark-destructive: "#ff8fa8"
  dark-border: "#292f36"
  dark-input: "#6c7783"
  dark-sidebar: "#0b0d0f"
  dark-popover: "#1f2429"
  dark-tone-1: "#8ab6ff"
  dark-tone-2: "#e3b455"
  dark-tone-3: "#bfa6ff"
  dark-tone-4: "#68cdd6"
  dark-tone-5: "#ef98c9"
  dark-tone-6: "#b2bcc7"
  dark-on-tone: "#101317"
typography:
  title:
    fontFamily: system-ui
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.025em
  section:
    fontFamily: system-ui
    fontSize: 13px
    fontWeight: 600
    lineHeight: 20px
  body:
    fontFamily: system-ui
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
  label:
    fontFamily: system-ui
    fontSize: 13px
    fontWeight: 500
    lineHeight: 20px
  field-name:
    fontFamily: system-ui
    fontSize: 12px
    fontWeight: 400
    lineHeight: 20px
  address:
    fontFamily: ui-monospace
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
rounded:
  sm: 3px
  md: 5px
  lg: 6px
  xl: 10px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 20px
  xl: 28px
components:
  frame:
    backgroundColor: "{colors.sidebar}"
    textColor: "{colors.foreground}"
  frame-dark:
    backgroundColor: "{colors.dark-sidebar}"
    textColor: "{colors.dark-foreground}"
  sheet:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.xl}"
  sheet-dark:
    backgroundColor: "{colors.dark-background}"
    textColor: "{colors.dark-foreground}"
  properties:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.foreground}"
    width: 352px
  properties-dark:
    backgroundColor: "{colors.dark-muted}"
    textColor: "{colors.dark-foreground}"
  hint:
    backgroundColor: "{colors.background}"
    textColor: "{colors.muted-foreground}"
  hint-dark:
    backgroundColor: "{colors.dark-background}"
    textColor: "{colors.dark-muted-foreground}"
  navigation-current:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.section}"
    rounded: "{rounded.lg}"
  navigation-current-dark:
    backgroundColor: "{colors.dark-background}"
    textColor: "{colors.dark-foreground}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    height: 28px
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.on-primary}"
  button-primary-dark:
    backgroundColor: "{colors.dark-primary}"
    textColor: "{colors.dark-on-primary}"
  button-primary-dark-hover:
    backgroundColor: "{colors.dark-primary-hover}"
    textColor: "{colors.dark-on-primary}"
  button-destructive:
    backgroundColor: "{colors.background}"
    textColor: "{colors.destructive}"
    rounded: "{rounded.lg}"
    height: 28px
  button-destructive-dark:
    backgroundColor: "{colors.dark-background}"
    textColor: "{colors.dark-destructive}"
  applied-filter:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-foreground}"
    rounded: "{rounded.md}"
    height: 28px
  applied-filter-dark:
    backgroundColor: "{colors.dark-accent}"
    textColor: "{colors.dark-accent-foreground}"
  tag:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.sm}"
  tag-dark:
    backgroundColor: "{colors.dark-secondary}"
    textColor: "{colors.dark-foreground}"
  service-mark:
    backgroundColor: "{colors.tone-1}"
    textColor: "{colors.on-tone}"
    rounded: "{rounded.md}"
    size: 24px
  service-mark-dark:
    backgroundColor: "{colors.dark-tone-1}"
    textColor: "{colors.dark-on-tone}"
---

# Design

## Overview

The admin is a workbench: people compare rows, open a record, change it, and go back, many times a day. It is compact and exact, and it tells what a value is before the value is read. The admin has never seen the API, so everything here follows from what a document can say, and nothing from what one vendor means.

Two surfaces carry it. The frame, which holds the header and the navigation, has one quiet tone. The content lies on it as one raised sheet.

## Colors

A burnt orange is the only accent. It fills the one main button, and marks links in prose, focus, and the filters that narrow a list. The current entry of the navigation is not orange but a piece of the sheet, so that the accent stays rare enough to be found.

Deleting and failures are crimson, far enough from the orange to be told apart, and always come with a word.

Six tones, `tone-1` to `tone-6`, tell values and services apart. A value gets the tone and the shape of its place among the choices that the document lists, or of its spelling when it lists none, and keeps them everywhere. Tones claim nothing: `paid` is not green, because no document says that it is good. With more values than tones two can share one, and the word beside the mark decides.

`muted-foreground` is for field names, addresses, times, and hints, and stays readable on every surface. `border` separates and carries no meaning, while `input` is darker because the edge of a field shows that it can be filled in.

The dark theme has the same roles with the values prefixed `dark-`. There the frame is darkest and what lies higher is lighter. The theme follows the system until a person chooses one.

## Typography

The system's own typeface, with Chinese faces in the stack, because loading a font would put a request and a delay into the page of a host. Text is 13px, and 12px for names of fields and hints. Only the title of a page is larger, and weight sets the other headings apart. Nothing is set in capitals.

Identifiers and addresses are monospaced, because they are compared letter by letter. Numbers have digits of equal width, and quantities stand at the right of their column.

## Layout

What counts is the width of the admin itself, not of the window, since a host may give it only a part of the page. The navigation stands on the left of a wide admin and opens as a panel in a narrow one. The bar of a page, with the way back and the buttons, stays in view while the sheet scrolls.

A **record** has two columns. The main one holds what is read: the title with the state beside it, long texts, related resources, and then the objects and lists inside the record. A column of 352px in the `muted` tone holds the short facts in groups: properties, times, and addresses. In a narrow sheet the facts come under the title, the first six of each group, and the rest on demand. A record of nothing but short facts spreads them over the sheet, so that no column stands empty. Fields without a value are named in one closed line.

A **list** has its toolbar directly on the table, and the table reaches both edges of the sheet. When the sheet gets narrower the state and the name of a record stay, and other columns go first.

A **first page** is an index in fixed columns, so that what the entries can do is compared down the page. The console shows the facts about its services, and a service shows its resources with their addresses and operations.

Text runs no wider than about 65 characters.

## Elevation & Depth

Depth comes from tone. The sheet has one fine shadow with a hairline around it, and menus, panels, and dialogs have a larger one because they lie over the page. Inside the sheet nothing is raised: hairlines separate rows, and the `muted` tone sets off a table head, the properties, and a message.

## Shapes

Radii are small, because the controls are: 10px for the sheet, 6px for controls, 5px for marks and menu entries, and 3px for tags.

## Components

Components are those of shadcn/ui, as installed. A difference is made where a component is used, or through a token.

- **Buttons** in the bar and the toolbar are 28px high, and 32px in forms like the fields. One on a page is filled: the one that creates or edits. Actions of the API are outlined, and deleting is crimson text on a crimson tint.
- **A state** is a tinted label with a shape and the word. Any other choice from a fixed set has the shape in grey and no tint, so that the state stays the first thing seen. Yes and no are a check and a dash with the word.
- **Filters** that apply are orange labels that can be removed. Up to three fields with fixed choices stand beside them, dashed until used, and apply at once. The others are in the panel, switches included, because many of them change how the API answers and few narrow the list.
- **Structures** inside a record open and close under their name. Small ones start open. Items with few plain values become a table, and an object with a single value takes one line, as in `liability.type`.
- **Forms** have the name beside the field, and above it when narrow. A hint shows two lines. A form opens with the fields that are required or filled in, eight fields at least, and the others open on demand.
- **Marks** identify without a logo. The product is three bars, the middle one shifted, like rows with one picked out. A service is one or two letters of its name on its tone, drawn in the page, so nothing is asked of another host.
- **The bar about the data** has the tone of the frame while the data is simulated, and an orange tint when the API is real, because that is where a mistake costs something.

## Do's and Don'ts

- Do use a token for every color, so that both themes follow.
- Do check a change at phone width, in both themes, and in both languages.
- Don't put a frame inside a frame. A table in a record is the only thing with an outline.
- Don't tell a state by color alone, and don't suggest that one is good or bad.
- Don't add an icon to a label that is clear without one.
