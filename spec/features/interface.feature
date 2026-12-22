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

  @interface/without-browser-storage @unit
  Scenario: The admin works in a browser that blocks storage
    Given a browser that lets the page store nothing
    When a person opens the admin
    Then it shows the API
    And signing in says that it needs the storage

  @interface/descriptions-are-formatted @unit
  Scenario: A description in the document is shown formatted
    Given a document whose descriptions use Markdown, or the formatting of web pages
    When a person reads them in the admin
    Then emphasis, lists, code, tables, and links are shown formatted
    And a heading is shown as bold text

  @interface/descriptions-run-nothing @unit
  Scenario: Nothing in a description runs or loads
    Given a description that holds code to run, frames, styles, images, and links that run code
    When a person reads it in the admin
    Then only its text and its safe formatting are shown
    And a link leads anywhere only when it is a web address or a mail address

  @interface/page-can-follow @unit
  Scenario: A page can follow the language and the theme of the admin
    Given a page that asks to be told the language and the theme that are shown
    When it asks, and again when a person changes either in any admin of the page, or the system changes its theme
    Then it is told the language and the theme that are now shown
