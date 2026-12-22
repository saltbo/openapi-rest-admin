Feature: Simulated data
  The site opens an API that needs an account without one, on records that exist only in the visitor's page.

  @simulation/managed-without-a-key @e2e
  Scenario: The records of an API that needs a key can be managed without one
    Given a visitor who has no key for an API that the site simulates
    When they open it
    Then they can browse, page through, open, add, change, and delete its records
    And nothing is sent to the API

  @simulation/says-which-data @e2e
  Scenario: The site always says whether its data is simulated or real
    Given a visitor on any page of the site
    When they open an API that is simulated, or one that is not
    Then the site says which of the two they see
    And it still says so while a form covers the page

  @simulation/reload-starts-over @unit
  Scenario: A reload brings the first records back
    Given a visitor who added, changed, and deleted simulated records
    When they reload the page
    Then the records are the ones they first saw

  @simulation/examples-first @unit
  Scenario: The examples of a document are the first records
    Given a document that gives examples of its records
    When a visitor lists them
    Then the first records are those examples

  @simulation/records-fit-the-document @unit
  Scenario: A record without an example fits its description
    Given a document that describes its records and gives no examples
    When a visitor lists them
    Then every record has the described fields, with values the document allows

  @simulation/paged-as-declared @unit
  Scenario: A simulated list is paged the way its document says
    Given lists that are paged by number, by offset, by cursor, and by a link
    When a visitor goes from page to page
    Then they see every record once

  @simulation/narrowed-by-a-field @unit
  Scenario: A simulated list can be narrowed by the value of a field
    Given a list that takes the value of a field of its records, or a text to search for
    When a visitor gives one
    Then only the records that match are listed

  @simulation/fictional-contacts @unit
  Scenario: Made-up contact data belongs to no one
    Given a document whose records have e-mail addresses, web addresses, host names, IP addresses, or telephone numbers
    When a visitor lists them
    Then those values are made up in ranges that are reserved for examples
    And the examples that the document gives stay as they are

  @simulation/ordered-as-asked @unit
  Scenario: A simulated list is ordered the way the visitor asks
    Given a list that declares which field it can be sorted by, and in which direction
    When a visitor asks for an order
    Then the records come in that order, with numbers sorted as numbers and records without a value last
    And a field that the records do not have leaves the order as it was

  @simulation/kept-as-entered @unit
  Scenario: A simulated record keeps what was entered
    Given an API that takes its records as a form, or as JSON
    When a visitor adds or changes a record
    Then the record has the entered values in the types the document gives them
    And fields that were left empty are not made up

  @simulation/records-under-a-record @unit
  Scenario: Each record has simulated records of its own under it
    Given a collection under the records of another collection
    When a visitor adds a record under one of them
    Then the others do not have it

  @simulation/refuses-the-rest @unit
  Scenario: What is not simulated is refused with the reason
    Given an operation that does more than manage records
    When a visitor starts it on simulated data
    Then it is refused, and the reason says that it is not simulated

  @simulation/asks-for-no-credentials @e2e
  Scenario: Simulated data asks for no credentials
    Given an API that needs a key
    When a visitor opens its simulated data and the settings of the connection
    Then no credentials are asked for

  @simulation/records-without-a-list @unit
  Scenario: Simulated records without a list are opened by their identifier
    Given an API that does not list its records
    When a visitor opens one by an identifier that exists, and one by another
    Then the first is shown
    And the second is missing, with the identifiers that exist

  @simulation/single-object @unit
  Scenario: A simulated single object keeps its changes
    Given an API with an object that exists once, for everyone or for each record
    When a visitor changes, deletes, or creates it
    Then it reads as they left it
    And the objects of other records stay as they were
