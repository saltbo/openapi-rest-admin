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

  @simulation/actions-answered @unit
  Scenario: Actions on simulated data answer as the document describes
    Given an API with actions on records, on lists, and on their own
    When a visitor runs them
    Then each answers what the document describes, or that it is done
    And an action that answers with the record keeps what was entered
    And an action on a record that does not exist is refused

  @simulation/whole-list @unit
  Scenario: A simulated list can be emptied and replaced as a whole
    Given a list whose API can delete or replace all of it
    When a visitor does so
    Then the list holds nothing, or only what they sent
    And when they name some of the records, the others stay

  @simulation/refuses-the-rest @unit
  Scenario: What the admin does not offer is refused with the reason
    Given an operation that the admin leaves out
    When a request for it reaches the simulated data
    Then it is refused, and the reason says so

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

  @simulation/unrecognized-identifier @unit
  Scenario: Simulated records without a recognized identifier can be found again
    Given an API whose records do not show the value that their address asks for
    When a visitor adds a record and opens one by a value that belongs to none
    Then the answer names the values that exist, and the new record is among them

  @simulation/single-object @unit
  Scenario: A simulated single object keeps its changes
    Given an API with an object that exists once, for everyone or for each record
    When a visitor changes, deletes, or creates it
    Then it reads as they left it
    And the objects of other records stay as they were
    And changing an object that was deleted does not bring it back when the API has an operation that creates it

  @simulation/content @unit
  Scenario: What is no record is simulated as what it is
    Given an API that reads a text, a file, and whether something is so
    When a visitor opens them on simulated data
    Then they get a text, a file that says it is simulated, and an answer that follows what they put there or took away

  @simulation/plain-values @unit
  Scenario: A simulated list of plain values keeps what is put into it
    Given an API that lists names and replaces them as a whole
    When a visitor replaces them
    Then the list holds the names they gave

  @simulation/records-not-described @unit
  Scenario: Simulated records without a description can still be told apart
    Given a list whose records the document does not describe
    When a visitor opens it
    Then each record has an identifier and a name, and opens by its identifier

  @simulation/says-what-it-ignores @unit
  Scenario: Simulated data says which conditions it does not follow
    Given a list that can be narrowed by an expression only the real API understands
    When a visitor gives one
    Then the site says that this list does not follow it
    And deleting everything that matches it is refused, and every record stays

  @simulation/starts-again @unit
  Scenario: Simulated data that could not be prepared is prepared again
    Given simulated data whose document could not be loaded
    When a visitor tries again
    Then they see the data

  @simulation/fields-that-may-be-null @unit
  Scenario: Simulated records have nothing in some of the fields that may be null
    Given a document that allows null for some fields
    When a visitor looks through the simulated records
    Then these fields are null in some records and have a value in others
