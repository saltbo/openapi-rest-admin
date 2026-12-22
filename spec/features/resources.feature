Feature: Resources
  The admin finds the resources of an API in its document, and needs no code written for them.

  @resources/opened-from-the-document @e2e
  Scenario: An API that follows the conventions opens as an admin from its document
    Given an API document that describes a collection and its records
    When an administrator opens the admin for that document
    Then they can browse the collection
    And they can open one of its records
