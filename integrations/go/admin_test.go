package ora

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"
)

func open(t *testing.T, handler http.Handler, address string) string {
	t.Helper()
	answer := httptest.NewRecorder()
	handler.ServeHTTP(answer, httptest.NewRequest(http.MethodGet, address, nil))
	if answer.Code != http.StatusOK || answer.Header().Get("Content-Type") != "text/html; charset=utf-8" {
		t.Fatalf("%s answered %d %s", address, answer.Code, answer.Header().Get("Content-Type"))
	}
	return answer.Body.String()
}

func optionsIn(t *testing.T, page string) map[string]any {
	t.Helper()
	call := regexp.MustCompile(`createAdminInterface\('#app', (.*)\);\n`).FindStringSubmatch(page)
	if call == nil {
		t.Fatalf("the page opens no admin:\n%s", page)
	}
	var options map[string]any
	if err := json.Unmarshal([]byte(call[1]), &options); err != nil {
		t.Fatal(err)
	}
	return options
}

// [spec: embedding/served-by-a-go-service]
func TestEveryAddressUnderTheHandlerOpensTheAdmin(t *testing.T) {
	admin := New(Config{Basename: "/admin", OpenapiDocUrl: "/openapi.json", SiteTitle: "Shop", Adapter: map[string]any{"version": 1}})

	for _, address := range []string{"/admin/", "/admin/r/orders/1?panel=edit"} {
		page := open(t, admin, address)
		if !strings.Contains(page, "/npm/openapi-rest-admin@"+version+"/dist/assets/openapi-rest-admin.js") {
			t.Errorf("%s does not load version %s:\n%s", address, version, page)
		}
		options := optionsIn(t, page)
		adapter, _ := options["adapter"].(map[string]any)
		if len(options) != 4 || options["basename"] != "/admin" || options["openapiDocUrl"] != "/openapi.json" || options["siteTitle"] != "Shop" || adapter["version"] != 1.0 {
			t.Errorf("%s has the options %v", address, options)
		}
	}
}

func TestTwoHandlersKeepTheirOwnConfiguration(t *testing.T) {
	first, second := New(Config{SiteTitle: "First"}), New(Config{SiteTitle: "Second"})

	for title, handler := range map[string]http.Handler{"First": first, "Second": second} {
		if got := optionsIn(t, open(t, handler, "/"))["siteTitle"]; got != title {
			t.Errorf("the admin of %s has the title %v", title, got)
		}
	}
}

func TestTextInTheConfigurationStaysText(t *testing.T) {
	title := "</script><script>alert(1)</script>\u2028{{version}}"
	page := open(t, New(Config{SiteTitle: title}), "/")

	if got := optionsIn(t, page)["siteTitle"]; got != title {
		t.Errorf("the title became %v", got)
	}
	if strings.Count(page, "<script") != 2 {
		t.Errorf("the title added a script:\n%s", page)
	}
}
