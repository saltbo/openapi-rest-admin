# ADR 0012: Every operation that changes something is an action somewhere

- Status: accepted
- Date: 2026-12-22

## Context

[ADR 0011](0011-a-resource-needs-no-list.md) gives a page to everything that can be read. In the preset APIs more than a thousand operations change something without creating, updating, or deleting a record: files that are only written, `POST` on a record that may mean anything, and operations on a whole list. They were left out because their purpose is not known. A person who has to use one is helped by reaching it under the name the document gives it, and is harmed only when the admin claims to know what it does.

## Decision

**The address decides the place, the document the title.** An operation without a purpose of its own is an action of the longest part of its address that is a place: a record or a single object, else a list, else its tag. The admin offers it with the title of the document and says nothing about its effect. `GET` never becomes an action by itself, because a page has to show what it answers. A question that is sent with a body, by `QUERY` or `POST`, is an action, because it needs a form.

**What the place does not know is asked for.** An address that goes on with further parameters makes a field for each in the form of the action, and is not a resource that nothing reads.

**What replaces or deletes a whole list is a class of its own** (`reachesAll`). The conventions recognize them by their address. They stand apart from the other actions, and are confirmed by typing the name of the list after the record it belongs to, as in `default/pods`. The name is what tells two lists apart that look alike on the screen, and typing it cannot happen by habit. An adapter corrects the class in both directions, because some APIs delete only the records that a body names, and others empty a list through another address.

**A record with dozens of actions shows a list with a search instead of a menu.** The list groups by the tags of the document, which are the only grouping it gives.

Alternatives that lost:

- Leaving out what is unclear until an adapter explains it. It hides the operation from the people who know the API, and leaves the work to somebody who writes adapters.
- Treating `POST` on a record as an update when its fields look alike. A wrong guess changes data under a label that says something else.
- An entry for each address that can only be written. It would be a page with nothing on it.

## Consequences

- What stays out is what the adapter leaves out or hides, each with the reason it gives, and an answer that never ends.
- The title is only as good as the document. Where actions of one place share a title, the admin adds the word of the address that differs.
- An operation that empties a list from another address than the list's own is confirmed like any other action until an adapter says that it reaches everything.
