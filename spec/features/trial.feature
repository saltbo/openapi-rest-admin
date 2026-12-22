Feature: Trying one's own API
  A visitor gives the document of their own API and gets its admin, without an account and without anything being stored on the site.

  @trial/from-an-address @e2e
  Scenario: A document at an address becomes an admin
    Given a visitor with the address of a public API document
    When they give it to the site and choose simulated or real records
    Then the admin of that API opens

  @trial/refused-document-is-uploaded @e2e
  Scenario: A document that other sites may not read is uploaded instead
    Given a document whose server does not let other sites read it
    When a visitor gives its address
    Then the site says so and asks for the file
    And the uploaded file opens as an admin

  @trial/shared-by-a-link @e2e
  Scenario: A link opens the same admin for someone else
    Given a visitor who tried an API and entered a credential for it
    When they share it and someone else opens the link
    Then the other person first sees the document and the address that requests go to
    And once they agree, the same place of the same admin opens
    And the credential is not in the link

  @trial/credentials-stay-out-of-links @unit
  Scenario: An address or an adapter that holds a credential is not taken
    Given an address with a password or a key in it, or an adapter that gives a value to a key
    When a visitor tries to use it
    Then the site refuses it and names what it found

  @trial/links-are-not-trusted @unit
  Scenario: A link cannot lead further than it shows
    Given links that were cut off, changed, or made to point elsewhere
    When someone opens them
    Then none leads to another site, and none sends requests to anything but a web address that is shown

  @trial/own-server-of-a-preset @e2e
  Scenario: A visitor connects a preset API to a server of their own
    Given an API that people run on servers of their own
    When a visitor gives the address of theirs and enters their token
    Then the admin shows the records of that server
