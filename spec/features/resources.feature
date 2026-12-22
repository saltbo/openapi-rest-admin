Feature: Resources
  The admin finds the resources of an API in its document, and needs no code written for them.

  @resources/opened-from-the-document @e2e
  Scenario: An API that follows the conventions opens as an admin from its document
    Given an API document that describes a collection and its records
    When an administrator opens the admin for that document
    Then they can browse the collection
    And they can open one of its records

  @resources/list-makes-a-resource @unit
  Scenario: A list of described records is a resource
    Given an API document with an address that lists records and describes their fields
    When the admin reads the document
    Then the list is a resource with those fields

  @resources/list-inside-an-envelope @unit
  Scenario: A list inside an envelope is found by its name
    Given lists that arrive inside an envelope, under a conventional name or the name of the resource
    When the admin reads the document
    Then each is a resource with the fields of its records
    And the admin knows where in the response the records are

  @resources/flat-records-preferred @unit
  Scenario: Records offered as map features and as flat data are read flat
    Given a list that an API offers both as features of a map and as other JSON
    When the admin reads the document
    Then its fields are those of the records, not of the features around them
    And the admin asks the API for that form

  @resources/unclear-list-is-not-guessed @unit
  Scenario: The admin does not guess which part of a response is the list
    Given a response with several lists, none of them named for the resource
    When the admin reads the document
    Then the response is shown whole, as a single object
    And a response that comes in pages makes no resource, and the reason names the lists it could not choose between

  @resources/records-without-a-list @unit
  Scenario: Records that can only be opened one at a time are a resource
    Given an API that reads a record by its identifier and has no list of such records
    When the admin reads the document
    Then the records are a resource without a list
    And the operations that add, change, and delete them belong to it

  @resources/single-object @unit
  Scenario: Something that exists once is a resource
    Given an API with settings that exist once, for everyone or for each record of a collection
    When the admin reads the document
    Then each is a resource with its fields, named by what it is
    And the operations that change or delete it belong to it

  @resources/post-to-a-single-object @unit
  Scenario: Sending values to a single object changes it only when the document shows so
    Given single objects that take values, some of them the fields they have and some of them others
    When the admin reads the document
    Then values that match its fields change the object
    And an operation that could as well start something else stays out with its reason

  @resources/operations-by-purpose @unit
  Scenario: A resource knows how to read, create, change, and delete its records
    Given a collection with operations on it and on its records
    When the admin reads the document
    Then each operation belongs to the resource for its purpose

  @resources/word-under-a-record-is-an-action @unit
  Scenario: A word under a record that only takes a POST is an action of the record
    Given a record whose address has a further word under it, where the document has no other operation and nothing else claims the address
    When the admin reads the document
    Then the resource of the record offers an action named by that word, for its records
    And an address that something else claims, or that does not go through a record, stays out with its reason

  @resources/same-name-different-address @unit
  Scenario: Resources that share a name stay apart
    Given an API with several collections of the same name at different addresses
    When the admin reads the document
    Then each is a resource of its own that can be opened by its address

  @resources/records-under-a-record @unit
  Scenario: A collection under a record belongs to the record's resource
    Given a collection whose address goes through a record of another collection
    When the admin reads the document
    Then it is a child of the other resource

  @resources/values-the-address-needs @unit
  Scenario: A collection under something that cannot be listed says which values its address needs
    Given a collection whose address goes through a record that no collection lists
    When the admin reads the document
    Then the resource names the values that must be given to open it

  @resources/identifier-from-the-address @unit
  Scenario: The identifier of a record is the field that its address asks for
    Given records whose address asks for a value that one of their fields holds
    When the admin reads the document
    Then that field is the identifier of the resource

  @resources/identifier-is-not-guessed @unit
  Scenario: An identifier that no field matches is reported as not recognized
    Given records whose address asks for a value that none of their fields holds
    When the admin reads the document
    Then the resource says that its identifier is not recognized, and why

  @resources/identifier-given-when-adding @unit
  Scenario: The identifier of a new record can be given when the API takes one
    Given an API that takes the identifier of a record when it is added
    When an administrator adds a record
    Then they can give its identifier

  @resources/paging-from-the-document @unit
  Scenario: The way a list is paged is taken from its document
    Given lists that are paged by number, by offset, by cursor, and not at all
    When the admin reads the document
    Then each resource knows its way of paging and where the total is

  @resources/left-out-operation-has-a-reason @unit
  Scenario: Every operation that belongs to no resource says why
    Given an API with operations that depart from the conventions
    When the admin reads the document
    Then every operation either belongs to one resource or carries the reason it does not

  @resources/read-without-the-interface @unit
  Scenario: A page can read the resources the admin finds without showing the admin
    Given a page that needs to know what the admin finds in a document
    When it reads the document with the package
    Then it gets the resources the admin would show, the examples of the document included
