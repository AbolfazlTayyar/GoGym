package athlete_test

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/AbolfazlTayyar/gogym/internal/athlete"
	"github.com/AbolfazlTayyar/gogym/internal/coach"
	"github.com/AbolfazlTayyar/gogym/internal/measurement"
	"github.com/AbolfazlTayyar/gogym/internal/movement"
	"github.com/AbolfazlTayyar/gogym/internal/plan"
	"github.com/AbolfazlTayyar/gogym/internal/platform/httpx"
	"github.com/AbolfazlTayyar/gogym/internal/platform/testutil"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

const athletesPath = "/api/v1/athletes"

// newTestRouter wires the coach module too, since athlete requests need a real coach's token, and the
// plan and measurement modules, to check what an athlete's delete does to them.
func newTestRouter(t *testing.T) (*gin.Engine, *gorm.DB) {
	t.Helper()

	db := testutil.NewDB(t)

	coachSvc := coach.NewService(coach.NewRepository(db), "test-secret", time.Hour)
	athleteSvc := athlete.NewService(athlete.NewRepository(db))

	gin.SetMode(gin.TestMode)
	router := gin.New()

	v1 := router.Group("/api/v1")
	protected := v1.Group("")
	protected.Use(coach.AuthMiddleware(coachSvc))

	coach.RegisterRoutes(v1, protected, coach.NewHandler(coachSvc, false))
	athlete.RegisterRoutes(protected, athlete.NewHandler(athleteSvc))
	measurement.RegisterRoutes(protected, measurement.NewHandler(measurement.NewService(measurement.NewRepository(db), athleteSvc)))
	plan.RegisterRoutes(v1, protected, plan.NewHandler(plan.NewService(plan.NewRepository(db), athleteSvc, movement.NewService(movement.NewRepository(db)), coachSvc, measurement.NewService(measurement.NewRepository(db), athleteSvc))))

	return router, db
}

type athleteResponse struct {
	ID              string   `json:"id"`
	FirstName       string   `json:"first_name"`
	LastName        string   `json:"last_name"`
	Phone           string   `json:"phone"`
	ExperienceLevel *string  `json:"experience_level"`
	Goal            *string  `json:"goal"`
	Injuries        *string  `json:"injuries"`
	Height          *float64 `json:"height"`
	BirthDate       *string  `json:"birth_date"`
	AthleteType     string   `json:"athlete_type"`
}

type listMeta struct {
	Total  int64 `json:"total"`
	Limit  int   `json:"limit"`
	Offset int   `json:"offset"`
}

type envelope struct {
	Success bool             `json:"success"`
	Data    json.RawMessage  `json:"data"`
	Error   *httpx.ErrorBody `json:"error"`
	Meta    json.RawMessage  `json:"meta"`
}

func decodeEnvelope(t *testing.T, rec *httptest.ResponseRecorder, wantStatus int) envelope {
	t.Helper()

	require.Equal(t, wantStatus, rec.Code, "body: %s", rec.Body.String())

	var env envelope
	require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &env))

	return env
}

func do(t *testing.T, router *gin.Engine, method, target, token, body string) *httptest.ResponseRecorder {
	t.Helper()

	req := httptest.NewRequest(method, target, bytes.NewReader([]byte(body)))
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}

	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)

	return rec
}

// createCoach goes through coach.Service because the API has no signup route.
func createCoach(t *testing.T, router *gin.Engine, db *gorm.DB, phone string) string {
	t.Helper()

	const password = "correct-horse-battery-staple"

	// Create never issues a token, so the service needs no JWT settings.
	_, err := coach.NewService(coach.NewRepository(db), "", 0).Create(context.Background(), coach.CreateInput{
		FirstName: "Test",
		LastName:  "Coach",
		Phone:     phone,
		Password:  password,
	})
	require.NoError(t, err)

	credentials := fmt.Sprintf(`{"phone":%q,"password":%q}`, phone, password)
	rec := do(t, router, http.MethodPost, "/api/v1/auth/login", "", credentials)
	decodeEnvelope(t, rec, http.StatusOK)

	// The tests send the cookie's token back as a Bearer header, which the middleware also accepts.
	return testutil.Cookie(t, rec, coach.AuthCookieName)
}

func createAthlete(t *testing.T, router *gin.Engine, token, body string) athleteResponse {
	t.Helper()

	rec := do(t, router, http.MethodPost, athletesPath, token, body)
	env := decodeEnvelope(t, rec, http.StatusCreated)
	assert.True(t, env.Success)
	assert.Nil(t, env.Error)

	var created athleteResponse
	require.NoError(t, json.Unmarshal(env.Data, &created))

	return created
}

func listAthletes(t *testing.T, router *gin.Engine, token, query string) ([]athleteResponse, listMeta) {
	t.Helper()

	rec := do(t, router, http.MethodGet, athletesPath+query, token, "")
	env := decodeEnvelope(t, rec, http.StatusOK)
	assert.True(t, env.Success)
	assert.Nil(t, env.Error)

	var athletes []athleteResponse
	require.NoError(t, json.Unmarshal(env.Data, &athletes))

	var meta listMeta
	require.NoError(t, json.Unmarshal(env.Meta, &meta))

	return athletes, meta
}

func names(athletes []athleteResponse) []string {
	out := make([]string, 0, len(athletes))
	for _, a := range athletes {
		out = append(out, a.FirstName)
	}
	return out
}

func TestAthleteLifecycle(t *testing.T) {
	router, db := newTestRouter(t)

	coachA := createCoach(t, router, db, "09121110001")
	coachB := createCoach(t, router, db, "09121110002")

	created := createAthlete(t, router, coachA, `{
		"first_name": "Sara", "last_name": "Ahmadi", "phone": "09121230001",
		"experience_level": "beginner", "goal": "lose 5kg", "height": 168
	}`)
	require.NotEmpty(t, created.ID)
	assert.Equal(t, athlete.TypePrivate, created.AthleteType, "athlete_type defaults to private")
	require.NotNil(t, created.ExperienceLevel)
	assert.Equal(t, athlete.ExperienceBeginner, *created.ExperienceLevel)

	createAthlete(t, router, coachA, `{"first_name":"Reza","last_name":"Karimi","phone":"09121230002"}`)

	// Coach B's matching name makes a cross-tenant leak visible in the search below.
	createAthlete(t, router, coachB, `{"first_name":"Sara","last_name":"Beheshti","phone":"09121230003"}`)

	t.Run("created athletes appear in the coach's list", func(t *testing.T) {
		athletes, meta := listAthletes(t, router, coachA, "")

		assert.ElementsMatch(t, []string{"Sara", "Reza"}, names(athletes))
		assert.Equal(t, int64(2), meta.Total)
		assert.Equal(t, 20, meta.Limit, "the default page size is reported back")
		assert.Equal(t, 0, meta.Offset)
	})

	t.Run("search matches a partial name, case-insensitively", func(t *testing.T) {
		athletes, meta := listAthletes(t, router, coachA, "?q=sar")

		require.Len(t, athletes, 1)
		assert.Equal(t, "Sara", athletes[0].FirstName)
		assert.Equal(t, "Ahmadi", athletes[0].LastName, "coach B's Sara is not in coach A's results")
		assert.Equal(t, int64(1), meta.Total)
	})

	t.Run("search matches the last name too", func(t *testing.T) {
		athletes, _ := listAthletes(t, router, coachA, "?q=KARIM")

		require.Len(t, athletes, 1)
		assert.Equal(t, "Reza", athletes[0].FirstName)
	})

	t.Run("search matches across the first and last name", func(t *testing.T) {
		athletes, _ := listAthletes(t, router, coachA, "?q=reza%20kar")

		require.Len(t, athletes, 1)
		assert.Equal(t, "Karimi", athletes[0].LastName)
	})

	t.Run("another coach's athletes never appear", func(t *testing.T) {
		athletes, meta := listAthletes(t, router, coachB, "")

		require.Len(t, athletes, 1)
		assert.Equal(t, "Beheshti", athletes[0].LastName)
		assert.Equal(t, int64(1), meta.Total)
	})

	t.Run("a wildcard in the search is matched literally", func(t *testing.T) {
		athletes, meta := listAthletes(t, router, coachA, "?q=%25")

		assert.Empty(t, athletes, "a bare %% must not match every athlete")
		assert.Equal(t, int64(0), meta.Total)
	})

	t.Run("the list is rejected without a token", func(t *testing.T) {
		rec := do(t, router, http.MethodGet, athletesPath, "", "")
		require.Equal(t, http.StatusUnauthorized, rec.Code)
	})
}

func TestList_AthleteTypeFilter(t *testing.T) {
	router, db := newTestRouter(t)
	token := createCoach(t, router, db, "09121110003")

	createAthlete(t, router, token, `{"first_name":"Private","last_name":"One","phone":"09121230011"}`)
	createAthlete(t, router, token, `{"first_name":"Public","last_name":"Two","phone":"09121230012","athlete_type":"public"}`)

	t.Run("defaults to private only", func(t *testing.T) {
		athletes, meta := listAthletes(t, router, token, "")

		require.Len(t, athletes, 1)
		assert.Equal(t, athlete.TypePrivate, athletes[0].AthleteType)
		assert.Equal(t, int64(1), meta.Total, "the total counts the filtered set, not the roster")
	})

	t.Run("public athletes are reachable, not hidden", func(t *testing.T) {
		athletes, _ := listAthletes(t, router, token, "?athlete_type=public")

		require.Len(t, athletes, 1)
		assert.Equal(t, "Public", athletes[0].FirstName)
	})

	t.Run("all returns both", func(t *testing.T) {
		athletes, meta := listAthletes(t, router, token, "?athlete_type=all")

		assert.ElementsMatch(t, []string{"Private", "Public"}, names(athletes))
		assert.Equal(t, int64(2), meta.Total)
	})

	t.Run("the filter and the search compose", func(t *testing.T) {
		athletes, _ := listAthletes(t, router, token, "?athlete_type=all&q=pub")

		require.Len(t, athletes, 1)
		assert.Equal(t, "Public", athletes[0].FirstName)
	})
}

func TestList_Paginates(t *testing.T) {
	router, db := newTestRouter(t)
	token := createCoach(t, router, db, "09121110004")

	const total = 5
	for i := range total {
		createAthlete(t, router, token, fmt.Sprintf(
			`{"first_name":"Athlete%d","last_name":"Test","phone":"091212300%02d"}`, i, i+20))
	}

	first, meta := listAthletes(t, router, token, "?limit=2")
	require.Len(t, first, 2)
	assert.Equal(t, int64(total), meta.Total, "the total is the whole match, not the page")
	assert.Equal(t, 2, meta.Limit)

	second, meta := listAthletes(t, router, token, "?limit=2&offset=2")
	require.Len(t, second, 2)
	assert.Equal(t, 2, meta.Offset)

	last, _ := listAthletes(t, router, token, "?limit=2&offset=4")
	require.Len(t, last, 1, "the final page is short")

	seen := append(append(names(first), names(second)...), names(last)...)
	assert.Len(t, seen, total)
	assert.ElementsMatch(t, []string{"Athlete0", "Athlete1", "Athlete2", "Athlete3", "Athlete4"}, seen,
		"the pages partition the roster with no overlap or gap")
}

func TestCreate_RejectsBadInputWithFieldErrors(t *testing.T) {
	router, db := newTestRouter(t)
	token := createCoach(t, router, db, "09121110005")

	rec := do(t, router, http.MethodPost, athletesPath, token,
		`{"first_name":"Sara","last_name":"","phone":"+15550001111","athlete_type":"vip"}`)

	env := decodeEnvelope(t, rec, http.StatusBadRequest)
	assert.False(t, env.Success)
	assert.Equal(t, "null", string(env.Data))
	require.NotNil(t, env.Error)
	assert.Equal(t, httpx.CodeValidationFailed, env.Error.Code)
	assert.Contains(t, env.Error.Fields, "last_name")
	assert.Contains(t, env.Error.Fields, "phone")
	assert.Contains(t, env.Error.Fields, "athlete_type")

	athletes, _ := listAthletes(t, router, token, "")
	assert.Empty(t, athletes, "a rejected create writes nothing")
}

func TestCreate_IgnoresCoachIDInBody(t *testing.T) {
	router, db := newTestRouter(t)

	victim := createCoach(t, router, db, "09121110006")
	attacker := createCoach(t, router, db, "09121110007")

	createAthlete(t, router, victim, `{"first_name":"Sara","last_name":"Ahmadi","phone":"09121230031"}`)

	// Plant the victim's real coach id, so the test fails if the body is trusted.
	meEnv := decodeEnvelope(t, do(t, router, http.MethodGet, "/api/v1/coaches/me", victim, ""), http.StatusOK)
	var me struct {
		ID string `json:"id"`
	}
	require.NoError(t, json.Unmarshal(meEnv.Data, &me))

	createAthlete(t, router, attacker, fmt.Sprintf(
		`{"first_name":"Planted","last_name":"Row","phone":"09121230032","coach_id":%q}`, me.ID))

	athletes, _ := listAthletes(t, router, victim, "")
	assert.Equal(t, []string{"Sara"}, names(athletes), "the planted row landed under the attacker, not the victim")
}

func TestGet(t *testing.T) {
	router, db := newTestRouter(t)

	owner := createCoach(t, router, db, "09121110009")
	intruder := createCoach(t, router, db, "09121110010")

	created := createAthlete(t, router, owner, `{
		"first_name": "Sara", "last_name": "Ahmadi", "phone": "09121230051",
		"experience_level": "advanced", "injuries": "left knee", "goal": "compete", "height": 165, "birth_date": "1998-03-02",
		"athlete_type": "public"
	}`)

	t.Run("the owner gets the full profile", func(t *testing.T) {
		env := decodeEnvelope(t, do(t, router, http.MethodGet, athletesPath+"/"+created.ID, owner, ""), http.StatusOK)
		assert.True(t, env.Success)

		var got map[string]any
		require.NoError(t, json.Unmarshal(env.Data, &got))

		assert.Equal(t, created.ID, got["id"])
		assert.Equal(t, "Sara", got["first_name"])
		assert.Equal(t, "Ahmadi", got["last_name"])
		assert.Equal(t, "09121230051", got["phone"])
		assert.Equal(t, athlete.ExperienceAdvanced, got["experience_level"])
		assert.Equal(t, "left knee", got["injuries"])
		assert.Equal(t, "compete", got["goal"])
		assert.InDelta(t, 165, got["height"], 0)
		assert.Equal(t, "1998-03-02", got["birth_date"])
		assert.Equal(t, athlete.TypePublic, got["athlete_type"])
		assert.Contains(t, got, "created_at")
		assert.Contains(t, got, "updated_at")
	})

	t.Run("another coach gets 404, not 403", func(t *testing.T) {
		env := decodeEnvelope(t, do(t, router, http.MethodGet, athletesPath+"/"+created.ID, intruder, ""), http.StatusNotFound)
		assert.Equal(t, "null", string(env.Data))
		require.NotNil(t, env.Error)
		assert.Equal(t, httpx.CodeNotFound, env.Error.Code)
	})

	t.Run("a malformed id is 404", func(t *testing.T) {
		decodeEnvelope(t, do(t, router, http.MethodGet, athletesPath+"/not-a-uuid", owner, ""), http.StatusNotFound)
	})

	t.Run("a soft-deleted athlete is 404", func(t *testing.T) {
		removed := createAthlete(t, router, owner, `{"first_name":"Gone","last_name":"Athlete","phone":"09121230052"}`)
		require.NoError(t, db.Delete(&athlete.Athlete{}, "id = ?", removed.ID).Error)

		decodeEnvelope(t, do(t, router, http.MethodGet, athletesPath+"/"+removed.ID, owner, ""), http.StatusNotFound)
	})
}

// GORM's soft-delete scope comes from the model, so a Count without one would include deleted rows.
func TestList_ExcludesSoftDeletedAthletes(t *testing.T) {
	router, db := newTestRouter(t)
	token := createCoach(t, router, db, "09121110008")

	kept := createAthlete(t, router, token, `{"first_name":"Kept","last_name":"Athlete","phone":"09121230041"}`)
	removed := createAthlete(t, router, token, `{"first_name":"Removed","last_name":"Athlete","phone":"09121230042"}`)

	require.NoError(t, db.Delete(&athlete.Athlete{}, "id = ?", removed.ID).Error)

	athletes, meta := listAthletes(t, router, token, "")

	require.Len(t, athletes, 1)
	assert.Equal(t, kept.ID, athletes[0].ID)
	assert.Equal(t, int64(1), meta.Total, "the total excludes the soft-deleted row too")

	var stillStored int64
	require.NoError(t, db.Unscoped().Model(&athlete.Athlete{}).
		Where("id = ? AND deleted_at IS NOT NULL", removed.ID).Count(&stillStored).Error)
	assert.Equal(t, int64(1), stillStored, "soft delete preserves the row")
}

func athletePath(id string) string {
	return athletesPath + "/" + id
}

func TestUpdate_RoundTripsAndClearsOmittedOptionalFields(t *testing.T) {
	router, db := newTestRouter(t)
	token := createCoach(t, router, db, "09121110401")
	created := createAthlete(t, router, token,
		`{"first_name":"Sara","last_name":"Ahmadi","phone":"09121230401","goal":"lose 5kg","height":168,"birth_date":"1998-03-02","experience_level":"beginner","injuries":"knee"}`)

	body := `{"first_name":"Sara","last_name":"Karimi","phone":"09121230499","goal":"tone","athlete_type":"private"}`
	env := decodeEnvelope(t, do(t, router, http.MethodPut, athletePath(created.ID), token, body), http.StatusOK)
	var updated athleteResponse
	require.NoError(t, json.Unmarshal(env.Data, &updated))

	got := decodeEnvelope(t, do(t, router, http.MethodGet, athletePath(created.ID), token, ""), http.StatusOK)
	var fetched athleteResponse
	require.NoError(t, json.Unmarshal(got.Data, &fetched))

	for _, a := range []athleteResponse{updated, fetched} {
		assert.Equal(t, "Karimi", a.LastName)
		assert.Equal(t, "09121230499", a.Phone)
		require.NotNil(t, a.Goal)
		assert.Equal(t, "tone", *a.Goal)
		assert.Nil(t, a.Height, "an omitted optional field is cleared")
		assert.Nil(t, a.BirthDate)
		assert.Nil(t, a.ExperienceLevel)
		assert.Nil(t, a.Injuries)
	}
}

func TestUpdate_RejectsBadInputAndAMissingType(t *testing.T) {
	router, db := newTestRouter(t)
	token := createCoach(t, router, db, "09121110402")
	created := createAthlete(t, router, token, `{"first_name":"Sara","last_name":"Ahmadi","phone":"09121230402","athlete_type":"public"}`)

	env := decodeEnvelope(t, do(t, router, http.MethodPut, athletePath(created.ID), token,
		`{"first_name":"Sara","last_name":"Ahmadi","phone":"123"}`), http.StatusBadRequest)
	require.NotNil(t, env.Error)
	assert.Equal(t, httpx.CodeValidationFailed, env.Error.Code)
	assert.Equal(t, httpx.MsgFieldRequired, env.Error.Fields["athlete_type"])
	assert.Contains(t, env.Error.Fields, "phone")

	got := decodeEnvelope(t, do(t, router, http.MethodGet, athletePath(created.ID), token, ""), http.StatusOK)
	var fetched athleteResponse
	require.NoError(t, json.Unmarshal(got.Data, &fetched))
	assert.Equal(t, "public", fetched.AthleteType, "a rejected update changes nothing")
}

func TestUpdate_SwitchingToPublicMovesBetweenLists(t *testing.T) {
	router, db := newTestRouter(t)
	token := createCoach(t, router, db, "09121110403")
	created := createAthlete(t, router, token, `{"first_name":"Sara","last_name":"Ahmadi","phone":"09121230403"}`)

	private, _ := listAthletes(t, router, token, "")
	require.Len(t, private, 1)

	decodeEnvelope(t, do(t, router, http.MethodPut, athletePath(created.ID), token,
		`{"first_name":"Sara","last_name":"Ahmadi","phone":"09121230403","athlete_type":"public"}`), http.StatusOK)

	private, _ = listAthletes(t, router, token, "")
	assert.Empty(t, private, "gone from the default private list")
	public, _ := listAthletes(t, router, token, "?athlete_type=public")
	require.Len(t, public, 1)
	assert.Equal(t, created.ID, public[0].ID)
}

func TestDelete_AthleteAndEverythingUnderItBecomeNotFound(t *testing.T) {
	router, db := newTestRouter(t)
	token := createCoach(t, router, db, "09121110404")
	created := createAthlete(t, router, token, `{"first_name":"Sara","last_name":"Ahmadi","phone":"09121230404"}`)

	planEnv := decodeEnvelope(t, do(t, router, http.MethodPost, "/api/v1/plans", token,
		fmt.Sprintf(`{"athlete_id":%q,"title":"Mehr","start_date":"2026-09-23"}`, created.ID)), http.StatusCreated)
	var p struct {
		ID string `json:"id"`
	}
	require.NoError(t, json.Unmarshal(planEnv.Data, &p))
	mEnv := decodeEnvelope(t, do(t, router, http.MethodPost, athletePath(created.ID)+"/measurements", token,
		`{"date":"2026-09-23","weight":70}`), http.StatusCreated)
	var m struct {
		ID string `json:"id"`
	}
	require.NoError(t, json.Unmarshal(mEnv.Data, &m))

	env := decodeEnvelope(t, do(t, router, http.MethodDelete, athletePath(created.ID), token, ""), http.StatusOK)
	assert.True(t, env.Success)
	assert.Equal(t, "null", string(env.Data))

	for _, path := range []string{
		athletePath(created.ID),
		athletePath(created.ID) + "/plans",
		"/api/v1/plans/" + p.ID,
		athletePath(created.ID) + "/measurements",
	} {
		decodeEnvelope(t, do(t, router, http.MethodGet, path, token, ""), http.StatusNotFound)
	}
	decodeEnvelope(t, do(t, router, http.MethodPut, "/api/v1/measurements/"+m.ID, token,
		`{"date":"2026-09-23","weight":71}`), http.StatusNotFound)

	list, _ := listAthletes(t, router, token, "?athlete_type=all")
	assert.Empty(t, list)

	var rows int64
	require.NoError(t, db.Table("plan").Where("id = ?", p.ID).Count(&rows).Error)
	assert.Equal(t, int64(1), rows, "nothing else is deleted")
}

func TestUpdateAndDelete_AnotherCoachsAthleteIsNotFound(t *testing.T) {
	router, db := newTestRouter(t)
	owner := createCoach(t, router, db, "09121110405")
	intruder := createCoach(t, router, db, "09121110406")
	created := createAthlete(t, router, owner, `{"first_name":"Sara","last_name":"Ahmadi","phone":"09121230405"}`)

	body := `{"first_name":"X","last_name":"Y","phone":"09121230405","athlete_type":"private"}`
	decodeEnvelope(t, do(t, router, http.MethodPut, athletePath(created.ID), intruder, body), http.StatusNotFound)
	decodeEnvelope(t, do(t, router, http.MethodDelete, athletePath(created.ID), intruder, ""), http.StatusNotFound)

	got := decodeEnvelope(t, do(t, router, http.MethodGet, athletePath(created.ID), owner, ""), http.StatusOK)
	var fetched athleteResponse
	require.NoError(t, json.Unmarshal(got.Data, &fetched))
	assert.Equal(t, "Sara", fetched.FirstName, "the owner's athlete is untouched")
}
