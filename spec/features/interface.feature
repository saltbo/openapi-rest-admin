Feature: Interface
  The admin's own words are in English or Simplified Chinese, and it is light or dark. What comes from the API is shown as it is.

  @interface/language-of-the-reader @unit
  Scenario: The admin starts in the language that the browser prefers
    Given a browser that prefers one of the admin's languages
    When a person opens the admin for the first time
    Then it is in that language
    And it is in English when the browser prefers neither

  @interface/choice-is-remembered @unit
  Scenario: A chosen language and theme hold until they are changed
    Given a person who chose a language and a theme
    When they open the admin again
    Then it has both
    And a stored choice that cannot be read is reported and left as it is
