Feature: Requests
  The admin calls an API the way its document describes, and reports truthfully what the API answers.

  @requests/form-encoded-api @e2e
  Scenario: An API that takes forms can be paged and added to
    Given an API that takes forms and pages its lists by cursor
    When an administrator goes to the next page of a list and adds a record
    Then the next page follows the last record of the first
    And the new record arrives as a form

  @requests/refusal-shown-as-given @e2e
  Scenario: A refused request shows the status and reason the API gave
    Given an API that refuses a request
    When an administrator opens the resource
    Then they see the status and the reason of the refusal

  @requests/body-as-declared @unit
  Scenario: A record is sent in the encoding its operation declares
    Given operations that take JSON, a form, or a form in parts
    When the admin sends a record to each
    Then each receives it in its own encoding

  @requests/values-as-declared @unit
  Scenario: A value with several parts is written as the document says
    Given parameters that each declare how a list or an object is written
    When the admin sends them
    Then each is written in its declared style

  @requests/required-values-are-asked-for @unit
  Scenario: A value the API requires is asked for before the request
    Given an operation with a required value that nobody has given
    When the admin is about to call it
    Then no request is sent and the missing value is named
    And once it is given, it is sent with the request

  @requests/choice-of-server @unit
  Scenario: Requests go to the chosen server
    Given an API with several servers, one of which has parts to fill in
    When a person chooses that server and fills it in
    Then requests go to it
    And an operation with servers of its own still goes to those

  @requests/reasons-in-any-shape @unit
  Scenario: The reason of a refusal is found in the shapes APIs give it
    Given APIs that each describe a refusal in their own way
    When a request is refused
    Then the status is the one the API gave
    And the reason is the text the API gave, with the fields it names

  @requests/supplied-transport @unit
  Scenario: The page that embeds the admin can carry its requests
    Given a page that supplies its own way to send requests
    When the admin reads the document and the API
    Then every request goes through what the page supplied

  @requests/object-in-a-form-in-parts @unit
  Scenario: An object in a form of parts does not arrive as a file
    Given an operation that takes a form in parts with a file and an object
    When the admin sends both
    Then the file arrives with its name
    And the object arrives as a value of its own type, or field by field where the document says so

  @requests/long-numbers-kept @unit
  Scenario: A number that is too long to calculate with keeps every digit
    Given a record whose identifier is such a number
    When a person opens the record, changes it, and saves it
    Then the record they opened is the one that is changed
    And the number that is sent back has the digits it came with

  @requests/asks-for-what-is-described @unit
  Scenario: The API is asked for the form that its document describes
    Given operations that answer with JSON, with text, with a file, or with something the document does not name
    When the admin calls them
    Then each request asks for the described form
    And one without a description takes whatever comes

  @requests/browser-not-allowed @unit
  Scenario: A request that the browser blocks says what helps
    Given an API that answers programs and does not let a browser send a request from another site
    When the admin calls it
    Then a person reads that the API most likely does not allow this from a browser
    And that a console can forward the request

  @requests/list-without-content @unit
  Scenario: A list that is answered with no content is empty
    Given a list that the API answers with nothing at all, and calls that a success
    When a person opens it
    Then they see an empty list and no error

  @requests/list-in-preparation @unit
  Scenario: A list that the API still prepares can be asked for again
    Given a list that the API has accepted to prepare and does not have yet
    When a person opens it
    Then they read that the API is still preparing it, which is no error
    And they can ask again, and see the records once they are there
