Feature: Actions
  Everything an API can do beyond reading, adding, changing, and deleting is offered where a person would look for it.

  @actions/nearest-place @unit
  Scenario: An operation belongs to the nearest place its address goes through
    Given operations that change something under a record, under a single object, and under a list, with any number of words between
    When the admin reads the document
    Then each is an action of that record, object, or list
    And it is named by its summary, or else by the last words of its address

  @actions/without-a-place @unit
  Scenario: An operation that belongs to no resource is an action of its tag
    Given an API with operations that nothing it can read stands before
    When a person looks through the admin or searches it
    Then they find these operations under their tag, on a page of their own

  @actions/unclear-purpose @unit
  Scenario: An operation whose purpose is unclear is offered under the title of the document
    Given an operation on a record that may change it or start something
    When the admin reads the document
    Then it is an action with the title the document gives it
    And the admin does not say that it changes the record

  @actions/titles-apart @unit
  Scenario: Actions with the same title are told apart
    Given a record with several actions that the document gives the same title
    When the admin reads the document
    Then each title says in which word of its address, or in which purpose, it differs

  @actions/asks-for-the-address @unit
  Scenario: An action asks for the values that its address still needs
    Given an action of a record whose address goes on with a value that nothing on the page gives
    When a person starts it
    Then they are asked for that value, and it is required
    And the action runs at the address with that value

  @actions/found-among-many @e2e
  Scenario: An action is found among dozens
    Given a record on which dozens of things can be done, on a screen as narrow as a phone
    When a person opens all its actions and searches for one
    Then only the actions that match are listed
    And the one they choose opens its form

  @actions/whole-list-asks-for-its-name @e2e
  Scenario: Emptying a whole list asks for its name
    Given a list whose API can delete all of it at once
    When a person starts that
    Then they read that it reaches the whole list, and how many records that is
    And it runs only once they have typed the name of the list with the record it belongs to

  @actions/whole-list-not-by-accident @unit
  Scenario: Replacing or deleting everything does not happen by accident
    Given a list with ordinary actions, and one that deletes everything
    When a person opens the list
    Then the one that deletes everything stands apart in the menu and is no button
    And neither the Enter key nor a name that is not complete runs it

  @actions/answer-with-a-secret @unit
  Scenario: A secret in the answer of an action stays until the person is done with it
    Given an action that the API answers with a secret
    When a person runs it
    Then the secret stands first and can be copied
    And they are asked before it goes away

  @actions/answer-is-a-file @unit
  Scenario: An action that answers with a file offers to save it
    Given an action that the API answers with something other than text
    When a person runs it
    Then they can save the answer as a file, under the name the API gives

  @actions/link-runs-nothing @unit
  Scenario: A link to an action does not run it
    Given a link that leads to an action of a record
    When a person opens the link
    Then the action asks as if they had started it themselves
    And nothing is sent before they confirm

  @actions/shows-its-request @unit
  Scenario: Whatever changes something shows the request it will send
    Given a record that can be added, changed, and deleted, and an action whose title says something harmless
    When a person starts any of them
    Then they see the method and the full address before anything is sent
    And the values they enter for the address appear in it
    And a secret among those values is not readable

  @actions/adds-by-its-address @unit
  Scenario: Something is added to a list by naming it
    Given a list to which the API adds an entry at the address of that entry, without any content
    When a person opens the list
    Then they can add an entry by giving the value that names it

  @actions/starts-with-what-is-there @unit
  Scenario: An action that replaces something starts with what is there
    Given an action that replaces a part of a record, which can also be read
    When a person starts it
    Then the form holds the current values
    And after a change to one of them the others arrive as they were

  @actions/seldom-needed-options @unit
  Scenario: What an action seldom needs does not stand in front
    Given an action with content, a required option, and options that are not required
    When a person starts it
    Then the required option and the content are shown
    And the other options are closed below them, and are sent once they are filled in
