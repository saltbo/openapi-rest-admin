Feature: Services
  One deployment gives the admins of several services, which its configuration lists.

  @services/switched-between @e2e
  Scenario: A person moves between the admins of the configured services
    Given a console with three services
    When a person opens one from the first page and then switches to the others
    Then they manage the records of each
    And each admin has an address of its own that opens it again

  @services/found-on-the-first-page @unit
  Scenario: A service is found by its name, group, or address
    Given a console with services in several groups
    When a person searches on the first page
    Then only the services that match are shown
    And the search is kept in the address of the page

  @services/failure-stays-with-its-service @e2e
  Scenario: A service whose document cannot be opened leaves the others alone
    Given a console where the document of one service is not available
    When a person opens that service
    Then the reason is shown
    And they can still switch to another service and manage its records

  @services/first-page-explains @unit
  Scenario: The first page of a console says what the console and its services are for
    Given a configuration with an introduction and a line for each service, in one text or in each language
    When a person opens the console
    Then the introduction stands under the title and each service shows its line
    And the texts are in the language of the interface, also after a person changes it

  @services/single-service-without-a-console @unit
  Scenario: A console with one service is the admin of that service
    Given a configuration with one service
    When a person opens the console
    Then they are in the admin of that service
    And nothing offers a list of services or a switch between them

  @services/added-by-configuration @e2e
  Scenario: A service is added by changing the configuration and starting again
    Given a running console
    When a service is added to its configuration and the same program starts again
    Then a person can open the new service

  @services/mistaken-configuration-refused @unit
  Scenario: A mistake in the configuration is refused with its place
    Given a configuration with a mistake
    When it is read
    Then the console does not start with it
    And the message names the place of every mistake
