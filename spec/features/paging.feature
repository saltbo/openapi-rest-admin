Feature: Paging
  The admin moves through a list the way the API pages it.

  @paging/by-number-and-offset @unit
  Scenario: A list with a total can be opened at any page
    Given lists that are paged by number and by offset, and give a total
    When a page is asked for
    Then the request names that page the way the document declares

  @paging/by-link @unit
  Scenario: The link a response gives leads to the next page
    Given a list whose responses link to the next page
    When the next page is asked for
    Then the request goes to that link
    And the page without such a link is the last

  @paging/by-cursor @unit
  Scenario: The cursor a response gives leads to the next page
    Given a list whose responses give a cursor or an address for the next page
    When the next page is asked for
    Then the request carries that cursor or goes to that address

  @paging/after-the-last-record @unit
  Scenario: A list that only says there is more continues after its last record
    Given a list paged by cursor whose responses say only whether there is more
    When the next page is asked for
    Then the request asks for the records after the last one shown

  @paging/no-way-to-the-next-page @unit
  Scenario: A list that cannot be continued says why
    Given a list that may have more records than it shows
    When neither the document, an adapter, nor the response gives a way to them
    Then no next page is offered
    And the admin says what is missing

  @paging/end-of-a-list-without-a-total @unit
  Scenario: An empty page after a full one says that the list has ended
    Given a list that gives no total and whose last page is full
    When a person goes on to the next page
    Then they are told that there are no more records
    And they can go back to the page before

  @paging/whole-list-in-pages @unit
  Scenario: A long list that the API gives all at once is shown in pages
    Given a list that the API cannot page and that holds more records than a page shows
    When a person goes from page to page or chooses another page size
    Then they see one page at a time, with the number of all records
    And the API is asked once

  @paging/sizes-the-api-takes @unit
  Scenario: The admin asks for no more and no fewer records than a list allows
    Given a list whose document sets the fewest and the most records of a page
    When the admin asks for a page or for a few records to show beside another
    Then the number it asks for is within these limits
    And only page sizes within them are offered
