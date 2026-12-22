Feature: Embedding
  A page mounts the admin with a script. The two share a window and leave each other alone.

  @embedding/page-left-alone @e2e
  Scenario: Mounting the admin changes nothing else on the page
    Given a page with styles of its own
    When a script tag mounts the admin in one of its elements
    Then every other element of the page looks as before, also while the admin is used and after it is removed
    And the styles of the page do not reach the admin

  @embedding/services-side-by-side @unit
  Scenario: Services in one page share neither records nor credentials
    Given two services opened in one page
    When a person enters a credential for the first
    Then the first service receives it and the second does not
    And each shows its own records

  @embedding/server-of-the-page @unit
  Scenario: A page names the server of the API
    Given a page that gives the address of the API in place of the servers of the document
    When the admin calls the API
    Then every request goes to an address under it
    And a request that the document would send to another server is refused

  @embedding/credentials-of-the-page @unit
  Scenario: A page that takes care of credentials keeps the admin from asking for them
    Given a page that says its requests need no credentials from the person
    When a person opens the settings of the connection
    Then they see the server and no credentials to enter
