---
version: alpha
name: OpenAPI REST Admin
description: A console in which every service has its own color and mark, for people who do not write code.
colors:
  ground: "#f5f6f7"
  sheet: "#ffffff"
  ink: "#1c1f27"
  muted-ink: "#5e636e"
  line: "#dbdee3"
  field-edge: "#808693"
  destructive: "#b32322"
  dark-ground: "#101317"
  dark-sheet: "#1a1d24"
  dark-popover: "#22252d"
  dark-ink: "#eceef3"
  dark-muted-ink: "#a6abb4"
  dark-line: "#32353d"
  dark-field-edge: "#747a87"
  dark-destructive: "#f98f87"
  rust: "#8a4518"
  dark-rust: "#f9a779"
  ochre: "#755418"
  dark-ochre: "#e6b463"
  green: "#1d6c31"
  dark-green: "#89d293"
  pine: "#1d6957"
  dark-pine: "#61d6b8"
  lagoon: "#1c6572"
  dark-lagoon: "#67cfe3"
  azure: "#1c618a"
  dark-azure: "#80c7f8"
  blue: "#2952b6"
  dark-blue: "#9dbdff"
  violet: "#5d42af"
  dark-violet: "#bcb2fd"
  plum: "#7f3395"
  dark-plum: "#dda6ee"
  orchid: "#96266f"
  dark-orchid: "#f39fcf"
typography:
  title:
    fontFamily: system-ui
    fontSize: 28px
    fontWeight: 650
    lineHeight: 34px
    letterSpacing: -0.02em
  section:
    fontFamily: system-ui
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
  body:
    fontFamily: system-ui
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
  label:
    fontFamily: system-ui
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
  identifier:
    fontFamily: ui-monospace
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
rounded:
  sm: 6px
  md: 8px
  lg: 10px
  xl: 14px
  2xl: 18px
spacing:
  unit: 4.5px
  sm: 9px
  md: 18px
  lg: 27px
  xl: 36px
components:
  page:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
  sheet:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.2xl}"
  hint:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.muted-ink}"
  button-primary:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.lg}"
    height: 36px
  button-primary-dark:
    backgroundColor: "{colors.dark-blue}"
    textColor: "{colors.dark-ground}"
  button-destructive:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.destructive}"
    rounded: "{rounded.lg}"
    height: 36px
---

# Design

## Overview

The console is for colleagues who work with records and do not write code: support, operations, sales. They move between ten services in a day, so the first thing a page says is which one they are in. Every service has a color and a mark of its own, and its header, its place in the navigation, and its main button carry that color. The console itself has none.

Below the color the page speaks plainly. A row leads with a name, a record opens with a heading that says what it is and how it stands, and fields are named in words. The names that the API uses stay one step away for the people who need them.

## Colors

**Color means a service.** The pages that belong to the console, such as the list of services, are ink on grey, with a main button in ink, and the marks are the only color there. In a service one hue is everywhere, in five strengths:

| Strength | Where it is |
| --- | --- |
| Band | the header, under white text |
| Primary | the main button, links, the mark, the line under the current tab |
| Wash | the heading of a page, and the current place in the navigation |
| Ink | text on the wash |
| Ground | the page behind the sheets, with a trace of the hue |

There are ten hues, from rust to orchid. Red is not among them, because red is kept for deleting and for failures, and neither is olive, which turns to mud in a band. A hue sets only the angle and the chroma. The lightness of each strength is the same for all of them, so white on the band reaches 8:1 in every service, a link on a sheet 6:1, and in the dark theme at least 8:1.

**The hue comes from the id of the service**, by a hash, so it stays the same on every machine and when services are added, renamed, or reordered. Two services of a console can share a hue. Their marks still differ in letters, and mostly in shape. An admin embedded without a console takes the hue of its title.

A value may have a small dot, in one of six colors between cyan and magenta that stay with the value. That half of the circle suggests neither good nor bad, which the document does not say. The text of the value is always beside it.

## The marks

The mark of a service is one or two letters of its name in one of five soft shapes, filled with its primary color. Two words, a number, or a capital in the middle give two initials, as in GH for GitHub, and one word gives its first two letters. A Chinese name gives its first character. The mark is never a vendor's logo.

The mark of the product is four of these shapes in a square. In a service it is the way back to all services.

## Typography

The system's typeface, with Chinese faces in the stack. Text is 15px, a title 28px, and nothing but the title of a page is larger than 18px. A label above a value is 13px. Monospace is for what a person may have to copy exactly: identifiers, addresses, JSON. Numbers in a column have equal widths, and nothing is set in capitals.

Fields are named in words: `created_at` is shown as Created at, and `html_url` as HTML URL. The name that the API uses is in the tooltip, and the switch "API names" shows it everywhere, together with the addresses of resources.

## Layout

The navigation stands on the ground at the left, without a line, and opens as a panel in a narrow admin. What counts is the width of the admin itself, not of the window. Content stands on sheets.

- **The heading** of a page is a wash across its whole width: the way here, the title, the identifier, the state, the most telling times, and what can be done.
- **A list** has one row for a record: the name with the identifier beneath, then the state, then the time, then the rest. Ten rows fit a screen of 900px with everything around them.
- **A record** has its related resources as tabs right below the heading, after its details. The details are named groups: what it is, dates, numbers, yes or no, one group for each object inside it, and links. Two columns of label over value make a group, and long text takes both. An object deeper inside, and each entry of a list with several, is closed under its name or its first two values, unless it has four plain fields or fewer. Fields without a value are counted, and closed at the end.
- **The first page of a console** is a launcher: services under the names of their groups, each with its mark, its name, and what it is for.
- **A form** asks first for what is required and what names the record. More than a dozen fields leave the others behind "More fields".

Text runs no wider than about 65 characters. Tables take the whole width.

## Elevation & Depth

The ground is tinted, and sheets on it are white with one fine shadow, or lighter than the ground in the dark theme. Sheets do not lie on sheets. Menus, panels, and dialogs have a deeper shadow.

## Shapes

Controls have a radius of 10px, sheets 18px, dialogs 14px. States are pills. Lines separate the rows of a list, and the foot of a form from what scrolls beneath it.

## Components

Components are those of shadcn/ui, as installed. A difference is made where a component is used, or through a token. Controls are 36px high.

One button on a page is filled: the one that creates or edits. Actions of the API are outlined. Deleting is red text without a fill, with a bin, and stands last. The question that confirms it has a button with a red tint.

An empty place says in one sentence what it is and offers the way on. A place that loads has the outline of what comes.

## Do's and Don'ts

- Do set a hue with `data-hue`, and take every color from a token, so that hues and themes follow.
- Do check a change in a light hue, such as ochre, and in a deep one, such as violet, in both themes, in both languages, and at phone width.
- Don't use the color of a service for a state, or the console's own pages for a color.
- Don't tell a state by color alone, and don't call one good or bad when the document does not.
- Don't add emoji, illustrations, gradients, or a grid of icon cards.
