Feature: Forwarding
  The server of the console can carry the requests for a service that does not allow them from another site. It is not a way to reach anything else.

  @forwarding/service-that-refuses-other-pages @e2e
  Scenario: A service that refuses requests from other pages can be managed
    Given a service that does not allow requests from the page of the console
    When the configuration says that its requests are forwarded
    Then a person can read and add its records
    And the credentials they entered reach it

  @forwarding/off-until-asked-for @unit
  Scenario: Nothing is forwarded unless the configuration says so
    Given a service whose configuration does not mention forwarding
    When a request for it is sent to the server of the console
    Then the request is refused and the service receives nothing

  @forwarding/only-configured-addresses @unit
  Scenario: A request for an address that is not configured is refused
    Given a forwarded service
    When a request names another host, another port, a path outside the service, or an address written to look like the service
    Then the request is refused and nothing is sent

  @forwarding/redirect-not-followed @unit
  Scenario: A redirect of a service is not followed
    Given a forwarded service that answers with a redirect
    When a request is forwarded to it
    Then only the service receives it
    And the answer says that a redirect was not followed

  @forwarding/nothing-of-the-console-passed-on @unit
  Scenario: What the browser sends to the console itself does not reach a service
    Given a browser that holds cookies or a password for the address of the console
    When a request is forwarded
    Then the service receives only what the admin meant for it

  @forwarding/says-who-sends-it @unit
  Scenario: A forwarded request says who sends it
    Given a forwarded service that refuses requests without a user agent
    When a request is forwarded to it
    Then the request names the product, or what the adapter gave instead
    And it does not name the browser of the person

  @forwarding/pages-of-other-sites-refused @unit
  Scenario: A page of another site cannot have requests forwarded
    Given a page of another site that sends a form or a plain request to the server of the console
    When the request arrives
    Then it is refused and the service receives nothing

  @forwarding/answer-cannot-act-as-the-console @unit
  Scenario: The answer of a service cannot act as a page of the console
    Given a forwarded service that answers with a page, a script, or a cookie
    When the answer passes through the server of the console
    Then a browser that opens it neither shows nor runs it
    And it sets no cookie for the console

  @forwarding/credentials-not-recorded @unit
  Scenario: Forwarded credentials are not recorded
    Given a request that carries credentials in its headers, its address, and its body
    When it is forwarded, refused, or fails
    Then nothing that the server of the console writes contains them
