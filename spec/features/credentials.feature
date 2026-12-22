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
