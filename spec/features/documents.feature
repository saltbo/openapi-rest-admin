Feature: Documents
  The admin reads an API document as its author wrote it, whichever version and format they chose.

  @documents/every-version-gives-fields @unit
  Scenario: A document of any supported version gives its resources their fields
    Given the same API described in OpenAPI 2.0, 3.0, 3.1, and 3.2
    When the admin reads each document
    Then each gives the same resources with the same fields

  @documents/yaml @unit
  Scenario: A document written in YAML is read like one written in JSON
    Given an API document written in YAML
    When the admin reads it
    Then it gives the same resources as the document written in JSON

  @documents/shared-definitions @unit
  Scenario: A record described in parts has the fields of every part
    Given a record whose description combines several shared definitions
    When the admin reads the document
    Then the record has the fields of all of them

  @documents/alternatives @unit
  Scenario: A record that takes one of several forms has the fields of every form
    Given a list whose records each take one of several forms
    When the admin reads the document
    Then the record has the fields of all the forms
    And only a field that every form requires is required

  @documents/empty-values @unit
  Scenario: A field that may be empty is known to be so in every version
    Given documents that each say, in the way of their version, that a field may be empty
    When the admin reads them
    Then the field has its type and may be empty

  @documents/records-that-contain-themselves @unit
  Scenario: A record that refers to its own kind can still be read
    Given a record with a field that holds another record of the same kind
    When the admin reads the document
    Then the record has its fields
    And the description of the record ends

  @documents/broken-part-is-reported @unit
  Scenario: A broken part of a document is reported and does not hide the rest
    Given a document in which one record refers to a definition that does not exist
    When the admin reads it
    Then the missing definition is reported
    And the other resources have their fields

  @documents/not-an-api-document @unit
  Scenario: A file that is not a supported API document is refused with the reason
    Given a file that is not an API document of a supported version
    When the admin reads it
    Then it is refused with what is wrong with it
