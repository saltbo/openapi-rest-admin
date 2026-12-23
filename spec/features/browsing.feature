Feature: Browsing
  A person finds a resource, narrows its records, and reads one of them in full. The address always says where they are.

  @browsing/place-kept-in-the-address @e2e
  Scenario: The place in a list survives a reload and the way back
    Given a list that a person has filtered, sorted, and paged through
    When they reload the page, or open a record and go back
    Then the list has the same filter, order, and page

  @browsing/record-in-full @e2e
  Scenario: A record shows everything it holds and what belongs to it
    Given a record with an object and a list inside it, and records of another resource under it
    When a person opens the record
    Then they see the values inside the object and the list
    And they can go on to the records that belong to it

  @browsing/read-only-offers-no-change @e2e
  Scenario: Records that can only be read offer no change
    Given a resource whose document has only operations that read
    When a person opens its list and one of its records
    Then nothing offers to add, edit, or delete

  @browsing/values-no-list-gives @e2e
  Scenario: A resource opens once the values of its address are given
    Given a resource whose address needs values that no list in the API gives
    When a person enters these values
    Then the records at that address are shown
    And the address of the page holds the values

  @browsing/found-in-a-large-document @e2e
  Scenario: Any resource of a very large document is found by search
    Given a document with more than a thousand resources
    When a person searches for one by name or address
    Then they find it and can open it, also when it belongs to the records of another resource

  @browsing/only-declared-ways-to-narrow @unit
  Scenario: A list offers only the ways to narrow it that the document declares
    Given a list whose document declares some query parameters
    When the admin offers search, sorting, and filters
    Then each of them is one of these parameters
    And parameters for paging and for credentials are not among them

  @browsing/many-actions @unit
  Scenario: A record with many actions shows the first ones
    Given a record on which more can be done than fits beside its name
    When a person opens it
    Then the first actions are shown, and the others are in a menu
    And an action from the menu starts like the others
    And when a menu would be too long, all actions open in a panel instead

  @browsing/identifier-inside-an-object @unit
  Scenario: A record whose identifier is inside an object is named in the list
    Given records that hold their identifier inside an object
    When a person opens the list
    Then the first column shows the identifier and leads to the record

  @browsing/record-without-a-list @e2e
  Scenario: Records that the API does not list are opened by their identifier
    Given an API that can read a user by name and does not list its users
    When a person enters a name
    Then they see that user
    And the users they opened are offered again until the page is reloaded

  @browsing/objects-in-the-navigation @unit
  Scenario: Many single objects do not crowd out the collections
    Given a tag with collections and many single objects
    When a person looks at the navigation
    Then the collections come first
    And the objects are in a section of their own

  @browsing/many-related-resources @e2e
  Scenario: What belongs to a record is found among hundreds
    Given an account with hundreds of resources under it
    When a person opens the account and searches what belongs to it
    Then they see only what matches, and can open it for that account

  @browsing/overview-of-a-large-api @unit
  Scenario: The overview of a very large API stays short
    Given an API with more resources than anyone reads through
    When a person opens it
    Then its parts are listed closed, each with the number of its resources
    And what stays out is listed under the reason, operation by operation

  @browsing/format-in-the-address @unit
  Scenario: A record leads to what belongs to it when its address ends in a format
    Given an API whose addresses end in a format, such as /accounts/{id}.json
    When a person goes from an account to its calls
    Then the calls of that account are asked for
    And the way back names the account and leads to it

  @browsing/telling-values-inside-objects @unit
  Scenario: Records with hardly any plain value show the telling ones inside their objects
    Given records that hold their names, states, and times inside objects
    When a person opens the list
    Then the table shows them beside the identifier

  @browsing/times-as-times @unit
  Scenario: A moment that is counted in seconds is shown as a time
    Given a field that its document describes as a Unix time, in any spelling
    When a person sees its value
    Then it is a date with a time
