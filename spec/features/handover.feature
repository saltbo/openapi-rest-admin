Feature: Taking an admin home
  What a visitor sees on the site can run in their own project, embedded in a page or as a console.

  @handover/runs-elsewhere @e2e
  Scenario: The code and the configuration open the same admin
    Given a visitor with an admin open on the site
    When they run the embed code in an empty page, and the configuration in a console
    Then both open an admin with the same resources, on the same API

  @handover/text-stays-text @unit
  Scenario: Text from a document cannot change the code
    Given a document or an adapter with text that could end a script or a setting
    When the site writes the embed code and the configuration
    Then that text arrives in the admin as it was
