---
version: alpha
name: OpenAPI REST Admin
description: A quiet working surface for records of any API, light and dark.
colors:
  background: "#ffffff"
  foreground: "#15191e"
  primary: "#0b5a6b"
  on-primary: "#ffffff"
  secondary: "#eef1f3"
  muted: "#f2f5f6"
  muted-foreground: "#58626c"
  accent: "#e6eff1"
  accent-foreground: "#0a3f4b"
  destructive: "#b3261e"
  border: "#dfe4e8"
  input: "#868f99"
  sidebar: "#f6f8f9"
  dark-background: "#101417"
  dark-foreground: "#e9edf0"
  dark-primary: "#7cc7d6"
  dark-on-primary: "#06252c"
  dark-secondary: "#222a30"
  dark-muted: "#1a2025"
  dark-muted-foreground: "#9ba7b1"
  dark-accent: "#1d343b"
  dark-accent-foreground: "#c8e9f0"
  dark-destructive: "#ff8a80"
  dark-border: "#2b343b"
  dark-input: "#6b7783"
  dark-sidebar: "#151a1e"
typography:
  title:
    fontFamily: system-ui
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.025em
  section:
    fontFamily: system-ui
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
  body:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
  label:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
  address:
    fontFamily: ui-monospace
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
rounded:
  sm: 4px
  md: 6px
  lg: 8px
  xl: 12px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
components:
  page:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
  page-dark:
    backgroundColor: "{colors.dark-background}"
    textColor: "{colors.dark-foreground}"
  hint:
    backgroundColor: "{colors.background}"
    textColor: "{colors.muted-foreground}"
  hint-dark:
    backgroundColor: "{colors.dark-background}"
    textColor: "{colors.dark-muted-foreground}"
  navigation:
    backgroundColor: "{colors.sidebar}"
    width: 256px
  navigation-dark:
    backgroundColor: "{colors.dark-sidebar}"
  navigation-current:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-foreground}"
    rounded: "{rounded.md}"
  navigation-current-dark:
    backgroundColor: "{colors.dark-accent}"
    textColor: "{colors.dark-accent-foreground}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    height: 32px
  button-primary-dark:
    backgroundColor: "{colors.dark-primary}"
    textColor: "{colors.dark-on-primary}"
  button-destructive:
    backgroundColor: "{colors.background}"
    textColor: "{colors.destructive}"
    rounded: "{rounded.lg}"
    height: 32px
  button-destructive-dark:
    backgroundColor: "{colors.dark-background}"
    textColor: "{colors.dark-destructive}"
  badge:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.foreground}"
  badge-dark:
    backgroundColor: "{colors.dark-secondary}"
    textColor: "{colors.dark-foreground}"
  answer:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.foreground}"
    typography: "{typography.address}"
    rounded: "{rounded.lg}"
  answer-dark:
    backgroundColor: "{colors.dark-muted}"
    textColor: "{colors.dark-foreground}"
---

# Design

## Overview

The admin shows records of an API it has never seen, often inside a service with a look of its own. It stays quiet so that the records are what a person sees: one accent color, one typeface, hairlines instead of cards. It is dense enough to compare rows, and calm enough to work in for hours.

## Colors

A deep teal is the only accent. It marks what can be followed or done, and where a person is, and it never decorates. Greys lean slightly toward it. Red is kept for deleting and for failures.

`muted-foreground` is for field names, addresses, and hints. It stays readable on every surface, so it carries text, while `border` carries none. `input` is darker than `border` because the edge of a field is what shows that it can be filled in.

The dark theme uses the same roles with the values prefixed `dark-`. There the teal becomes light and the text on it dark. The theme follows the system until a person chooses one.

## Typography

The system's own typeface, with Chinese faces in the stack, because loading a font would put a request and a delay into the page of a host. Weight and size set headings apart, and nothing is set in capitals. Addresses and JSON are monospaced, and numbers that line up in a table have equal widths.

## Layout

The navigation stands on the left of a wide admin and opens as a panel in a narrow one. What counts is the width of the admin itself, not of the window, since a host may give it only a part of the page. Text runs no wider than about 65 characters, tables take the whole width. Pages of a console that belong to no service have no navigation, and stand in a centered column of at most 64rem.

## Elevation & Depth

Pages are flat, and lines separate their parts. Only what lies over the page has a shadow: menus, panels, and dialogs. In the dark theme these are also lighter than the page.

## Shapes

Controls and frames have an 8px radius, menu items and navigation entries 6px, and dialogs 12px.

## Components

Components are those of shadcn/ui, as installed. A difference is made where a component is used, or through a token. Buttons, fields, and menu entries are 32px high.

The services of a console are a list with hairlines, name over address, and under them the line that describes the service when the configuration gives one, and not a grid of cards. Their names carry no logo and no status.

One button on a page is filled: the one that creates or edits. Actions of the API are outlined. Deleting is red text on a red tint, and filled red appears nowhere.

## Do's and Don'ts

- Do use a token for every color, so that both themes follow.
- Do check a change at phone width, in both themes, and in both languages.
- Don't frame a section in a card, since a frame means a table, a nested object, or a message.
- Don't tell a state by color alone.
- Don't add an icon to a label that is clear without one.
