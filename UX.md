# UX

The interaction rules of the admin. They hold for every API it opens, so none of them depends on what one document says.

## What is offered

- **Only what the document declares.** Search, sorting, filters, page sizes, forms, and buttons appear when an operation or a parameter stands behind them. What the API cannot do has no disabled control, and nothing is searched or sorted in the browser over one page as if it were the whole list.
- **An operation outside create, read, update, and delete is a button with its own title**, on the record, the object, or the list that it acts on. It comes before Edit and Delete, and on a row it is in the row's menu. Up to three stand side by side. With more, the first two do and the others are in a menu, so that the heading stays one line on a wide screen.
- **More actions than a menu holds, which is eight, open as a list in the panel**, with a search and grouped by tag. A row's menu then shows the first five and leads to that list.
- **What replaces or deletes a whole list is never a button.** It stands last in the menu or the list of actions, under a heading that says so.
- **Descriptions from the document are shown formatted**, as Markdown and the formatting of web pages. Nothing in one runs or loads, and only web and mail addresses are links.
- **An API that does not list its records is no dead end.** The page of such a resource asks for the value that stands for a record, and offers New when the API creates them. Nothing is asked of the API before that.
- **What the admin leaves out is listed** at the end of the first page, with the reason, so that nobody takes a missing resource for an empty one. The rules of an adapter that find nothing in the document are listed below it.

## Where things are

- **Resources that stand on their own are in the navigation, grouped by tag.** A resource under a record or an object is reached from there or by search. A tag with a single resource of the same name is shown as that resource. In a large document the groups start closed.
- **Actions that belong to no resource have a page for their tag**, reached by the entry "Actions" in the tag, or by the tag itself when it holds nothing else. Search finds them too.
- **Collections come before single objects in a group.** More than three objects beside collections go into a closed section, "Settings and details", so that what people work with most stays in sight.
- **A resource is named by what it is**, never by its method. Its address stands below the name where two share one.
- **Search in the navigation finds every resource**, by name, address, and tag, including those under a record.
- **The header holds what applies to the whole admin**: server and credentials, or the server alone where the page takes care of credentials, language and theme, and the session. Signing in appears only when an identity provider is configured.
- **A record has a page of its own** when an operation reads it, with its fields in full and its related resources below. When none does, a panel shows what the list gave.
- **A single object is its own page**, with its fields and the buttons that the API has operations for. When the API answers that it does not exist, the page offers to create it, if the API can.
- **Related resources stay readable at any number.** A few lists are tabs with their first records, and a few others are links. More of them become one list with a search, grouped by tag and closed while it is long.
- **Large values open on demand.** Objects more than three levels deep start closed, and a long list inside a record shows its first items.
- **Editing, creating, and running an action happen in a panel** over the page they start from, on the right and as wide as the screen on a phone. Only a question is a dialog in the middle.

## Several services

- **The first page of a console lists the services** by the groups of the configuration, with a search over name, group, and address. With an introduction in the configuration, the title becomes the heading and the introduction stands under it, above the list, and a service may carry a line saying what it is for. It says nothing about whether a service works, because finding out would mean calling all of them.
- **Inside a service, the header leads to the others**: back to the list, and a switch with the same search. Everything else is the admin of that service, as it is when embedded. Signing in is offered in the services that use it.
- **A service that cannot be opened keeps the header**, shows the reason and a way to try again, and leaves the others alone.
- **A person who comes back to a service finds it as it was left**, credentials included, until the page is reloaded.
- **A console with one service is that service's admin.** Nothing mentions others.

## The address

In a console the service comes first in the address. The resource, the record, search, filters, sorting, page, page size, and an open form, action, or record panel are in the address, so a reload, the back button, and a shared link lead to the same place. Changing how a list is narrowed or sorted starts at its first page. Text typed into a form, and credentials, never enter the address.

## Lists

- A list shows 10 records until a person chooses another size, or as near to that as the document allows. Only sizes that it allows are offered. One that the API gives all at once is shown in pages too, and is asked for once.
- The first column identifies the record and opens it, also when the identifier is inside an object of the record. Then come the fields that name it and those that tell its state. Records with hardly any plain field show such values from inside their objects. An adapter can name the columns, or the order of the fields. On a narrow screen the later columns go, and the record shows them.
- The page of a resource without a list offers the records that were opened or added before, from the memory of this page. A reload forgets them.
- A list that the API is still preparing says so, and offers to ask again. That is no error.
- An empty list says which case it is: there are no records, none match, or the page after the last was opened. The last two offer the way out.

## Forms

- A form asks for what the request takes, not for what the response shows. Identifiers are asked for when the request takes them.
- An edit sends only what changed when the API has an operation for it whose fields the document names. Where the admin replaces the record instead, fields that the form does not show are sent back as they were read.
- An action that replaces something the API can also read starts with what is there, like an edit.
- What an operation requires stands first, then its content. Its other options are closed below, with their number.
- A value that the API shows in another form than it takes, such as people where it takes names, is not filled in. The form names every such value before anything is sent, and says when leaving it empty loses it.
- A value that is refused is marked at its field, by the admin before sending or by the API after it, and everything entered stays.
- Leaving a form with changes asks first.

## Changes

- Deleting always asks, and the question names the record or the object. When the API takes values for deleting, a form asks for them.
- A record that was added where nothing lists it is opened. When its identifier is not known, the panel shows what the API answered.
- An action that asks for no values runs after a question. One that asks for values runs from its form, which also asks for what its address needs. A link to an action opens the question or the form and runs nothing.
- An action that reaches a whole list says so, with the number of records as far as the API tells it, and runs once the name of the list is typed, after the record it belongs to, as in `default/pods`. The button stays off until the name is complete, and Enter does not press it.
- When the API answers an action with content, the panel shows the answer, or offers to save it when it is a file. Values named like secrets stand first and stay until the person is done with them.
- The page waits for the API and then loads what it shows again. A short message confirms success. What the API gave only when a record was added, such as a secret, stays in the panel until the person is done with it, because nothing shows it again. A failure stays where it happened, with the status and reason the API gave and a way to try again. When the browser got no answer from another site, it says that the API may not allow browsers, and that a console can forward the request.
