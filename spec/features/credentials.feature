Feature: Credentials
  The admin calls an API with the credentials of the person using it, and reveals them to no one.

  @credentials/session-stays-out-of-the-console @e2e
  Scenario: A signed-in session keeps its credentials out of the browser console
    Given an administrator has signed in
    When they open a resource
    Then the admin reads the resource with their credentials
    And the browser console shows none of those credentials

  @credentials/refused-sign-in-stays-out-of-the-console @e2e
  Scenario: A refused sign-in keeps its credentials out of the browser console
    Given an administrator is signing in
    When the identity provider refuses the sign-in
    Then the browser console says why the sign-in was refused
    And the browser console shows none of the credentials that were exchanged

  @credentials/entered-ones-leave-no-trace @e2e
  Scenario: Credentials a person enters open the API and are kept nowhere
    Given an API that refuses requests without credentials
    When an administrator enters their credentials in the admin
    Then the admin reads the API with them
    And they are not in the browser's storage, its address bar, or its console
    And a reload of the page asks for them again

  @credentials/sent-where-declared @unit
  Scenario: Each kind of credential goes where the document says
    Given documents that ask for a key, for a name and password, or for a token
    When a person enters each of them
    Then each request carries the credential in the place the document declares

  @credentials/only-what-the-operation-asks-for @unit
  Scenario: A request carries only the credentials its operation asks for
    Given an API whose operations ask for different credentials, or for none
    When a person has entered all of them
    Then each request carries those of one way in that its operation accepts
    And an open operation is called without any

  @credentials/bound-to-their-api @unit
  Scenario: Credentials are never sent to an address they were not entered for
    Given a person entered credentials for one address of an API
    When a request goes to another address, by a choice of server, by the document, or by a link in a response
    Then the credentials are not sent there

  @credentials/not-carried-by-a-redirect @e2e
  Scenario: Credentials do not follow a redirect
    Given an API that answers with a redirect to another address
    When the admin calls it with credentials
    Then the other address receives none of them
    And the administrator is told why

  @credentials/reload-resumes-the-session @e2e
  Scenario: A reload resumes a signed-in session without having stored it
    Given an administrator has signed in, and the browser's storage holds none of their credentials
    When they reload the page while the identity provider still knows them
    Then they are signed in again without being asked

  @credentials/kept-from-the-code-of-a-page @unit
  Scenario: Code of the page that embeds the admin cannot send credentials elsewhere
    Given a page that gives the admin code for its requests, and a person who entered credentials for the API
    When that code directs a request with those credentials to another address
    Then the request is not sent, and the person is told why
    And a request that stays with the API still does not follow a redirect

  @credentials/no-key-in-the-address @unit
  Scenario: An API key never reaches the address of the page
    Given an API that takes its key as a query parameter and links to the next page with the key in the link
    When a person goes to the next page
    Then the address of the page does not hold the key

  @credentials/kept-to-the-service-they-were-entered-for @e2e
  Scenario: Credentials entered for one service never reach another
    Given a console with several services, and credentials entered for one of them
    When a person uses the other services
    Then none of their requests carries those credentials
    And they are still in place when the person comes back

  @credentials/shared-sign-in-only-for-declared-services @e2e
  Scenario: The shared sign-in reaches only the services that declare it
    Given a console with a shared sign-in, and services of which some declare it
    When a person signs in and uses all of the services
    Then the declared services receive their token
    And the others never do

  @credentials/requests-stay-with-their-service @unit
  Scenario: A document cannot send the credentials of a service elsewhere
    Given a service with a configured address
    When its document, its adapter, or a link in a response names another address
    Then nothing is sent there, and the person is told why

  @credentials/session-outlives-its-first-token @e2e
  Scenario: A session goes on when its first token ends
    Given an identity provider that gives tokens for a short time
    When a person keeps using a service after the first token has ended
    Then its requests carry a new token
    And they were not asked to sign in again

  @credentials/abandoned-sign-in-leaves-nothing @unit
  Scenario: A sign-in that was not finished leaves nothing in the browser
    Given a sign-in that was abandoned, or a session that the identity provider did not resume in time
    When a person opens the admin again, or goes on using it
    Then nothing of that attempt is left in the browser's storage
