Feature: Preset APIs
  The site is a console for well-known public APIs, so that a newcomer sees what the admin makes of an API they know.

  @presets/opens-on-records @unit
  Scenario: Every preset API has a resource with records
    Given the documents and adapters that the site keeps
    When a visitor opens any of the APIs and a resource that needs nothing entered
    Then the resource lists records
    And no rule of the API's adapter misses its document

  @presets/facts-of-each @e2e
  Scenario: The first page says what the admin covers of each API
    Given a visitor on the first page
    When they look at an API
    Then they see the version of its document, its number of resources, the share of its operations that is covered, whether it needs an adapter, and which data it can show
    And they find where the document comes from and under which licence

  @presets/missing-is-said @e2e
  Scenario: What the site does not have is answered as missing
    Given a script, a document, or a page that the site does not have
    When someone asks for it
    Then the answer says that it is missing, and does not pass for another page of the site
    And a visitor who opens such an address reads that there is no such page

  @presets/state-of-the-real-api @e2e
  Scenario: Every preset API says how far its real API was verified
    Given APIs that answer anyone, that need an account, and that a page cannot reach
    When a visitor looks at them on the first page
    Then each says whether its real API was verified, and what for
    And real data is offered only for those that a page can reach

  @presets/key-of-the-visitor @e2e
  Scenario: A real API that needs an account takes the visitor's own key
    Given a visitor with a key for an API that this site has not verified with an account
    When they open the API with real data and enter the key
    Then the site says that this is not verified
    And they can add, change, and delete records of their account, and the key goes to that API alone

  @presets/loads-itself-again @e2e
  Scenario: A page whose script has just been replaced loads itself again
    Given a visitor whose page names a script that a new version of the site has replaced
    When the script is missing
    Then the page loads itself again once and shows the site
    And it does not go on loading when the script stays missing
