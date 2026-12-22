package ora

import (
	_ "embed"
	"encoding/json"
	"net/http"
	"strings"
)

//go:embed page.html
var page string

// Config holds the options of createAdminInterface that are data. Adapter takes the address of an adapter, or a value that encodes to one in JSON.
type Config struct {
	Basename         string `json:"basename,omitempty"`
	OpenapiDocUrl    string `json:"openapiDocUrl"`
	SiteTitle        string `json:"siteTitle,omitempty"`
	Server           string `json:"server,omitempty"`
	Adapter          any    `json:"adapter,omitempty"`
	OidcIssuer       string `json:"oidcIssuer,omitempty"`
	OidcClientId     string `json:"oidcClientId,omitempty"`
	OidcRedirectUri  string `json:"oidcRedirectUri,omitempty"`
	OidcResponseType string `json:"oidcResponseType,omitempty"`
	OidcScope        string `json:"oidcScope,omitempty"`
	OidcAudience     string `json:"oidcAudience,omitempty"`
}

// New returns a handler that answers every address with the page of the admin. It panics when the adapter cannot be encoded in JSON.
func New(config Config) http.Handler {
	encoded, err := json.Marshal(config)
	if err != nil {
		panic(err)
	}
	body := []byte(strings.NewReplacer("{{version}}", version, "{{config}}", string(encoded)).Replace(page))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		_, _ = w.Write(body)
	})
}
