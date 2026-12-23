Feature: Adapters
  An API that departs from the conventions is connected by an adapter that says how it differs, without changing the API.

  @adapters/collection-without-a-list @e2e
  Scenario: Records that have no list of their own can be managed through an adapter
    Given an API that finds records only by their status, and an adapter that takes this search for the list
    When an administrator opens the admin
    Then they can browse, open, add, change, and delete the records

  @adapters/list-at-another-address @unit
  Scenario: Records whose list lives at another address are asked for with the values the person gave
    Given an API that lists the records of an owner at one address and opens them at another, and an adapter that joins the two
    When a person names an owner and opens the list and a record
    Then both requests carry that owner

  @adapters/reading-changes-nothing @unit
  Scenario: Opening a list or a record cannot be made to change anything
    Given an adapter that names an operation which may change records as the way to list or read them
    When the admin reads it
    Then the adapter is refused, and the operation is named

  @adapters/in-the-document-or-apart @unit
  Scenario: An adapter means the same inside the API document and apart from it
    Given one set of rules, written once in the document and once as a file of its own
    When the admin reads each
    Then both give the same resources

  @adapters/apart-wins-over-the-document @unit
  Scenario: A rule in a separate adapter wins over the same rule in the document
    Given a document with rules of its own and a separate adapter that changes one of them
    When the admin reads both
    Then the changed rule is the adapter's
    And the other rules of the document still hold

  @adapters/one-rule-for-every-resource @unit
  Scenario: One rule can hold for every resource of an API
    Given an API that changes each kind of record in the same unconventional way
    When an adapter says so once
    Then the records of every resource it fits can be changed

  @adapters/resource-wins-over-the-whole @unit
  Scenario: A rule for one resource wins over the rule for every resource
    Given a rule for every resource and a different one for a single resource
    When the admin reads the adapter
    Then the single resource follows its own rule
    And the others follow the common one

  @adapters/corrected-resource @unit
  Scenario: An adapter corrects what the admin inferred about a resource
    Given a resource whose identifier, paging, or place of its records was not recognized
    When an adapter names them
    Then the resource has them as the adapter says

  @adapters/values-sent-with-a-request @unit
  Scenario: An adapter gives the values that an operation needs
    Given a list that answers only when a value is chosen
    When an adapter gives that value
    Then the list is asked for with it

  @adapters/fields-in-order @unit
  Scenario: An adapter decides which fields are shown and which come first
    Given a record with many fields
    When an adapter orders some and hides others
    Then the ordered fields come first
    And the hidden ones are not shown

  @adapters/hidden-resource @unit
  Scenario: A resource that an adapter hides is not in the admin
    Given an adapter that hides a resource
    When the admin reads the document
    Then the resource is absent
    And its operations carry the reason that the adapter gives

  @adapters/actions @unit
  Scenario: An adapter names what else can be done with a record
    Given an operation that is neither reading nor changing a record
    When an adapter names it as an action of the resource
    Then the resource offers the action for its records

  @adapters/actions-of-the-conventions @unit
  Scenario: An adapter renames an action that the conventions give, or removes it
    Given a resource with an action that the conventions found under a word
    When an adapter gives that word another title, or says that there is no such action
    Then the action carries the new title, or is absent and its operation says that the adapter left it out

  @adapters/action-reaches-all @unit
  Scenario: An adapter says whether an action reaches everything
    Given an operation on a whole list that only touches what is named in it, and one elsewhere that deletes everything
    When an adapter says so of each
    Then the first is an ordinary action
    And the second is confirmed like one that empties a list

  @adapters/mistake-says-where @unit
  Scenario: A mistake in an adapter is refused with its place
    Given an adapter with a setting that does not exist, or with rules that contradict each other
    When the admin reads it
    Then it is refused
    And every mistake is reported with its place in the adapter

  @adapters/rule-that-finds-nothing @unit
  Scenario: A rule that finds nothing in the document does not stop the admin
    Given an adapter that names an address, an operation, or a field that this version of the API does not have
    When a person opens the admin
    Then it opens, and every other rule holds
    And the first page says which rules find nothing, and where each stands in the adapter

  @adapters/other-version-is-refused @unit
  Scenario: An adapter of an unknown version is refused
    Given an adapter written for a version that this admin does not know
    When the admin reads it
    Then it is refused with the version that is expected

  @adapters/requests-changed-by-code @unit
  Scenario: A page that embeds the admin can change requests and responses with its own code
    Given a page that embeds the admin and gives it code for requests and responses
    When the admin calls the API
    Then the API receives the request as that code changed it
    And the admin reads the response as that code changed it

  @adapters/credentials-of-the-api @unit
  Scenario: An adapter says which credentials an API takes
    Given a document that leaves out a way to authenticate, or describes one that people cannot use as it stands
    When an adapter adds the way, replaces it, or leaves it out
    Then the admin asks for the credentials as the adapter says

  @adapters/title-of-a-resource @unit
  Scenario: An adapter gives a resource another name
    Given a resource whose document names it badly
    When an adapter gives it a title
    Then the admin shows the resource under that title

  @adapters/resource-without-a-list @unit
  Scenario: An adapter names records or an object that the conventions do not find
    Given an API whose records, or whose single object, are read in an unconventional place
    When an adapter names the operation that reads them, or says that there is no list
    Then they are a resource without a list

  @adapters/addresses-left-out @unit
  Scenario: An adapter leaves out addresses by their pattern
    Given an API that offers the same data at many addresses
    When an adapter leaves out the addresses that match a pattern
    Then none of them is in the admin
    And their operations carry the reason that the adapter gives

  @adapters/title-keeps-the-kind @unit
  Scenario: A title does not change what a resource is
    Given a record, a list, or a single object to which an adapter gives nothing but titles for it and its actions
    When the admin reads the adapter
    Then it is the same kind of resource as before, with the same operations

  @adapters/what-comes-first @unit
  Scenario: An adapter says which resources come first
    Given an API whose document starts with what few people need
    When an adapter names the resources that come first
    Then the navigation and the overview start with them, in that order
    And the others follow as the document orders them

  @adapters/headers-an-operation-needs @unit
  Scenario: An adapter gives a header that the document leaves out
    Given an API whose operations need a fixed header that its document does not mention
    When an adapter gives the header for the addresses that need it
    Then every request to them carries it, and no other request does
    And an adapter that gives a credential this way is refused

  @adapters/columns-inside-objects @unit
  Scenario: An adapter names the columns of a table
    Given records whose telling values are inside objects
    When an adapter names those values as columns
    Then the table shows the identifier and these columns, in that order

  @adapters/fields-a-new-record-needs @unit
  Scenario: An adapter says what a new record cannot do without
    Given an API that refuses a record without a value that its document calls optional
    When an adapter says that the value is needed and a person adds a record
    Then the form shows the field first in its group and asks for its value
    And nothing is sent without it
