Feature: Answers that are no records
  What an API reads as a text, a file, or a plain yes has a page of its own, and is never more than something to look at or to save.

  @answers/has-its-place @unit
  Scenario: What an API reads as something else than records has a page
    Given an API that reads a text, a value, a file, and whether something is so
    When the admin reads the document
    Then each has its place, under the record its address goes through
    And the admin knows of each what it will be

  @answers/text-in-the-page @unit
  Scenario: A text is shown in the page
    Given an address of an API that answers with a text
    When a person opens it
    Then they read the text as the API gave it

  @answers/never-run-as-a-page @e2e
  Scenario: Content of an API is never run as a web page
    Given an API that answers with a web page, once when it is read and once when an action is run, and that offers a file which is one
    When a person opens the answers and saves the file
    Then they see the markup as text
    And nothing in it runs or loads

  @answers/file-with-its-name @unit
  Scenario: A file is saved under the name the API gives
    Given an address of an API that answers with a file
    When a person downloads it
    Then it is fetched only then, with the credentials of the connection
    And it is saved under the name the API gives, or else one made from its address

  @answers/yes-or-no @unit
  Scenario: An answer without content says yes or no
    Given an address of an API that only confirms or denies something
    When a person opens it
    Then they read "Yes" when the API confirms it, and "No" when it knows no such thing

  @answers/not-described @unit
  Scenario: An answer that the document does not describe is shown as it comes
    Given an address whose answer the document does not describe
    When a person opens it
    Then they see what the API answered
    And the page says that the document does not describe it

  @answers/kept-elsewhere @unit
  Scenario: A file that the API keeps at another address can be opened there
    Given a file that the API hands out by leading to another address
    When a person downloads it and the credentials may not follow there
    Then the page says so
    And it offers to open the address of the API itself

  @answers/text-called-json @unit
  Scenario: A text that the API calls JSON is shown as it came
    Given an API that answers with plain text and calls it JSON
    When a person opens the answer or runs the action that gives it
    Then they read the text as the API gave it
    And a list or a record that cannot be read is still reported as an error
