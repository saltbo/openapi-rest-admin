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
