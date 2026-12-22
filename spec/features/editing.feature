Feature: Editing
  A person adds, changes, and deletes records, and runs the other operations of an API, with forms that ask for what each request takes.

  @editing/conventional-resource @e2e
  Scenario: A resource that follows the conventions can be managed
    Given a resource whose document has every operation of the conventions
    When a person adds a record, opens it, changes one of its fields, and deletes it
    Then the API receives each of these, and the change names only the field that changed
    And the record is gone from the list

  @editing/action-of-a-record @e2e
  Scenario: An operation that is not create, read, update, or delete is a button
    Given an API that can cancel an order, and rules that name this action
    When a person runs it on an order and confirms
    Then the order is cancelled
    And they see what the API answered

  @editing/refused-value-marked @e2e
  Scenario: A refused value is marked at its field and nothing entered is lost
    Given a form for a new record
    When a value breaks a rule of the document, or the API refuses it and names the field
    Then the reason stands at that field
    And everything entered is still there

  @editing/unsent-changes @e2e
  Scenario: Leaving a form with unsent changes asks first
    Given a form in which a person has entered something
    When they close it or go back
    Then they are asked whether to discard it
    And the form is as they left it when they choose to go on

  @editing/nothing-where-a-value-belongs @unit
  Scenario: A record that holds nothing in an optional field can be edited
    Given a record with null in fields that the document describes only by their values
    When a person opens it to edit another field
    Then those fields are empty and do not keep the form from being sent
    And they are sent only when the person fills them in

  @editing/change-without-named-fields @unit
  Scenario: A record is edited by its fields when the document names them only for replacing it
    Given a resource whose document names no fields for a change, and names them for replacing the record
    When a person edits a record
    Then the form has these fields
    And the record is sent back whole, with the change in it

  @editing/given-only-once @unit
  Scenario: What the API gives only when a record is added is shown to the person
    Given an API that answers a new record with a secret and does not show it with the record afterwards
    When a person adds a record
    Then they see the secret, and can take it with them
    And they are asked before it goes away
