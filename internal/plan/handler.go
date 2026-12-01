package plan

import (
	"errors"
	"fmt"
	"net/http"
	"time"

	"github.com/AbolfazlTayyar/gogym/internal/athlete"
	"github.com/AbolfazlTayyar/gogym/internal/measurement"
	"github.com/AbolfazlTayyar/gogym/internal/platform/httpx"
	"github.com/AbolfazlTayyar/gogym/internal/platform/ratelimit"
	"github.com/AbolfazlTayyar/gogym/internal/platform/tenant"
	"github.com/gin-gonic/gin"
)

// paramAthleteID must match the athlete module's /athletes/:id wildcard; gin panics on two names for one segment.
const paramAthleteID = "id"

const (
	paramPlanID     = "id"
	paramDayID      = "id"
	paramBlockID    = "id"
	paramShareToken = "token"
)

// The public plan page makes one request per open, so this only stops someone walking tokens.
const (
	sharedRateLimitMax    = 30
	sharedRateLimitWindow = time.Minute
)

const (
	shareStatusActive  = "active"
	shareStatusExpired = "expired"
)

// planSummaryResponse is the one summary shape: the athlete's plan list and the current plans list both return it.
type planSummaryResponse struct {
	ID         string   `json:"id" example:"9b2d4f1a-6c3e-4a7b-8d5f-1e2c3b4a5d6e"`
	AthleteID  string   `json:"athlete_id" example:"3f0b1c6e-2a1d-4f7b-9c3e-6d5a4b3c2d1e"`
	Title      string   `json:"title" example:"Cut phase 1"`
	Note       *string  `json:"note" example:"Deload every 4th week"`
	StartDate  string   `json:"start_date" example:"2026-09-15"`
	IsCurrent  bool     `json:"is_current" example:"true"`
	DayLabels  []string `json:"day_labels" example:"A,B,C,D,E"`
	BlockCount int      `json:"block_count" example:"43"`
	CreatedAt  string   `json:"created_at" example:"2026-09-10T18:00:00Z"`
	UpdatedAt  string   `json:"updated_at" example:"2026-09-10T18:00:00Z"`
}

func newPlanSummaryResponse(p *Plan, isCurrent bool, size Size) planSummaryResponse {
	return planSummaryResponse{
		ID:         p.ID.String(),
		AthleteID:  p.AthleteID.String(),
		Title:      p.Title,
		Note:       p.Note,
		StartDate:  p.StartDate.Format(time.DateOnly),
		IsCurrent:  isCurrent,
		DayLabels:  size.DayLabels,
		BlockCount: size.BlockCount,
		CreatedAt:  p.CreatedAt.Format(time.RFC3339),
		UpdatedAt:  p.UpdatedAt.Format(time.RFC3339),
	}
}

// planDetailResponse nests every level as an array, never null, so an empty day or plan needs no special case.
type planDetailResponse struct {
	ID        string  `json:"id" example:"9b2d4f1a-6c3e-4a7b-8d5f-1e2c3b4a5d6e"`
	AthleteID string  `json:"athlete_id" example:"3f0b1c6e-2a1d-4f7b-9c3e-6d5a4b3c2d1e"`
	Title     string  `json:"title" example:"Cut phase 1"`
	Note      *string `json:"note" example:"Deload every 4th week"`
	StartDate string  `json:"start_date" example:"2026-09-15"`
	CreatedAt string  `json:"created_at" example:"2026-09-10T18:00:00Z"`
	UpdatedAt string  `json:"updated_at" example:"2026-09-10T18:00:00Z"`
	// SourcePlanID and SourcePlanTitle name the plan this one was copied from; both null when it wasn't
	// a copy or the source was deleted.
	SourcePlanID    *string       `json:"source_plan_id" example:"4d1c2b3a-5e6f-4a7b-8c9d-0e1f2a3b4c5d"`
	SourcePlanTitle *string       `json:"source_plan_title" example:"برنامه مهر"`
	Days            []dayResponse `json:"days"`
}

type dayResponse struct {
	ID         string          `json:"id" example:"5c1e2d3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f"`
	Label      string          `json:"label" example:"A"`
	OrderIndex int             `json:"order_index" example:"0"`
	Blocks     []blockResponse `json:"blocks"`
}

// blockResponse is the superset unit: a single movement and a superset differ only in len(movements).
type blockResponse struct {
	ID          string                  `json:"id" example:"7d2e3f4a-5b6c-4d7e-8f9a-0b1c2d3e4f5a"`
	OrderIndex  int                     `json:"order_index" example:"1"`
	Sets        int                     `json:"sets" example:"3"`
	RestSeconds *int                    `json:"rest_seconds" example:"60"`
	Notes       *string                 `json:"notes" example:"superset"`
	Movements   []blockMovementResponse `json:"movements"`
}

// blockMovementResponse carries the library's name and category so the client needs no lookup per movement.
type blockMovementResponse struct {
	ID              string   `json:"id" example:"2a3b4c5d-6e7f-4a8b-9c0d-1e2f3a4b5c6d"`
	MovementID      string   `json:"movement_id" example:"8e9f0a1b-2c3d-4e5f-8a6b-7c8d9e0f1a2b"`
	Name            string   `json:"name" example:"Pull-up"`
	Category        *string  `json:"category" example:"strength"`
	Reps            *int     `json:"reps" example:"10"`
	DurationSeconds *int     `json:"duration_seconds"`
	LoadKg          *float64 `json:"load_kg" example:"17.5"`
	OrderInBlock    int      `json:"order_in_block" example:"0"`
}

// movementHistoryResponse is one movement's last prescription in the athlete's other plans.
type movementHistoryResponse struct {
	MovementID      string   `json:"movement_id" example:"8e9f0a1b-2c3d-4e5f-8a6b-7c8d9e0f1a2b"`
	PlanID          string   `json:"plan_id" example:"4d1c2b3a-5e6f-4a7b-8c9d-0e1f2a3b4c5d"`
	PlanTitle       string   `json:"plan_title" example:"برنامه مهر"`
	StartDate       string   `json:"start_date" example:"2026-10-01"`
	Sets            int      `json:"sets" example:"3"`
	Reps            *int     `json:"reps" example:"10"`
	DurationSeconds *int     `json:"duration_seconds"`
	LoadKg          *float64 `json:"load_kg" example:"40"`
}

type shareResponse struct {
	Token     string `json:"token" example:"q3J9xK2mT0aLwV7nB4cD8e"`
	ExpiresAt string `json:"expires_at" example:"2026-12-14T10:00:00Z"`
}

// sharedPlanResponse is all a share link reveals. athlete, plan and latest_measurement are null when the
// link has expired; the coach is always there, so the athlete knows whom to ask for a new link.
type sharedPlanResponse struct {
	Status            string                     `json:"status" enums:"active,expired" example:"active"`
	ExpiresAt         string                     `json:"expires_at" example:"2026-12-14T10:00:00Z"`
	Coach             sharedCoachResponse        `json:"coach"`
	Athlete           *sharedAthleteResponse     `json:"athlete"`
	Plan              *sharedPlanDetail          `json:"plan"`
	LatestMeasurement *sharedMeasurementResponse `json:"latest_measurement"`
}

type sharedCoachResponse struct {
	FirstName string `json:"first_name" example:"علی"`
	LastName  string `json:"last_name" example:"رضایی"`
	Phone     string `json:"phone" example:"09121234567"`
}

// sharedAthleteResponse leaves out the athlete's phone, notes and everything else the page doesn't show.
type sharedAthleteResponse struct {
	FirstName string `json:"first_name" example:"سارا"`
	LastName  string `json:"last_name" example:"محمدی"`
}

// sharedPlanDetail drops the source plan's title, which may be another athlete's plan.
type sharedPlanDetail struct {
	Title     string        `json:"title" example:"برنامه آبان"`
	Note      *string       `json:"note" example:"Deload every 4th week"`
	StartDate string        `json:"start_date" example:"2026-11-15"`
	Days      []dayResponse `json:"days"`
}

// sharedMeasurementResponse drops the ids and timestamps; a metric the coach didn't record is null.
type sharedMeasurementResponse struct {
	Date    string   `json:"date" example:"2026-11-20"`
	Weight  *float64 `json:"weight" example:"62.5"`
	Chest   *float64 `json:"chest" example:"92"`
	Waist   *float64 `json:"waist" example:"70"`
	Abdomen *float64 `json:"abdomen" example:"78"`
	Arm     *float64 `json:"arm" example:"28"`
	Thigh   *float64 `json:"thigh" example:"55"`
	Hip     *float64 `json:"hip" example:"98"`
	Calf    *float64 `json:"calf" example:"35"`
}

func newSharedMeasurementResponse(m *measurement.Measurement) *sharedMeasurementResponse {
	if m == nil {
		return nil
	}
	return &sharedMeasurementResponse{
		Date:    m.Date.Format(time.DateOnly),
		Weight:  m.Weight,
		Chest:   m.Chest,
		Waist:   m.Waist,
		Abdomen: m.Abdomen,
		Arm:     m.Arm,
		Thigh:   m.Thigh,
		Hip:     m.Hip,
		Calf:    m.Calf,
	}
}

func newSharedPlanResponse(sp *SharedPlan) sharedPlanResponse {
	resp := sharedPlanResponse{
		Status:    shareStatusExpired,
		ExpiresAt: sp.ExpiresAt.UTC().Format(time.RFC3339),
		Coach: sharedCoachResponse{
			FirstName: sp.Coach.FirstName,
			LastName:  sp.Coach.LastName,
			Phone:     sp.Coach.Phone,
		},
	}
	if sp.Expired {
		return resp
	}

	resp.Status = shareStatusActive
	resp.Athlete = &sharedAthleteResponse{FirstName: sp.Athlete.FirstName, LastName: sp.Athlete.LastName}
	days := make([]dayResponse, 0, len(sp.Plan.Days))
	for i := range sp.Plan.Days {
		days = append(days, newDayResponse(&sp.Plan.Days[i]))
	}
	resp.Plan = &sharedPlanDetail{
		Title:     sp.Plan.Title,
		Note:      sp.Plan.Note,
		StartDate: sp.Plan.StartDate.Format(time.DateOnly),
		Days:      days,
	}
	resp.LatestMeasurement = newSharedMeasurementResponse(sp.LatestMeasurement)
	return resp
}

// The create requests have no binding tags on purpose: the service owns every rule, presence included.

type createRequest struct {
	AthleteID    string  `json:"athlete_id" example:"3f0b1c6e-2a1d-4f7b-9c3e-6d5a4b3c2d1e"`
	StartDate    string  `json:"start_date" example:"2026-09-15"`
	Title        string  `json:"title" example:"Cut phase 1"`
	Note         *string `json:"note" example:"Deload every 4th week"`
	SourcePlanID string  `json:"source_plan_id" example:"4d1c2b3a-5e6f-4a7b-8c9d-0e1f2a3b4c5d"`
}

type updateRequest struct {
	StartDate string  `json:"start_date" example:"2026-10-23"`
	Title     string  `json:"title" example:"برنامه آبان"`
	Note      *string `json:"note" example:"Deload every 4th week"`
}

type addDayRequest struct {
	Label      string `json:"label" example:"A"`
	OrderIndex *int   `json:"order_index" example:"0"`
}

type addBlockRequest struct {
	OrderIndex  *int    `json:"order_index" example:"1"`
	Sets        *int    `json:"sets" example:"3"`
	RestSeconds *int    `json:"rest_seconds" example:"60"`
	Notes       *string `json:"notes" example:"superset"`
}

// saveBlockRequest is one line of a saved day; its position in the array is its order.
type saveBlockRequest struct {
	Sets        *int                  `json:"sets" example:"3"`
	RestSeconds *int                  `json:"rest_seconds" example:"60"`
	Notes       *string               `json:"notes" example:"superset"`
	Movements   []saveMovementRequest `json:"movements"`
}

type saveMovementRequest struct {
	MovementID      string   `json:"movement_id" example:"8e9f0a1b-2c3d-4e5f-8a6b-7c8d9e0f1a2b"`
	Reps            *int     `json:"reps" example:"12"`
	DurationSeconds *int     `json:"duration_seconds" example:"45"`
	LoadKg          *float64 `json:"load_kg" example:"17.5"`
}

// addMovementRequest gives every field an example: Swagger UI pre-fills a missing one with 0, which fails validation.
type addMovementRequest struct {
	MovementID      string   `json:"movement_id" example:"8e9f0a1b-2c3d-4e5f-8a6b-7c8d9e0f1a2b"`
	Reps            *int     `json:"reps" example:"10"`
	DurationSeconds *int     `json:"duration_seconds" example:"30"`
	LoadKg          *float64 `json:"load_kg" example:"17.5"`
	OrderInBlock    *int     `json:"order_in_block" example:"0"`
}

func newPlanDetailResponse(p *Plan) planDetailResponse {
	days := make([]dayResponse, 0, len(p.Days))
	for i := range p.Days {
		days = append(days, newDayResponse(&p.Days[i]))
	}

	// The source's title is the sign it still exists; a source_plan_id without one is left out too.
	var sourceID *string
	if p.SourcePlanID != nil && p.SourceTitle != nil {
		id := p.SourcePlanID.String()
		sourceID = &id
	}

	return planDetailResponse{
		ID:              p.ID.String(),
		AthleteID:       p.AthleteID.String(),
		Title:           p.Title,
		Note:            p.Note,
		StartDate:       p.StartDate.Format(time.DateOnly),
		CreatedAt:       p.CreatedAt.Format(time.RFC3339),
		UpdatedAt:       p.UpdatedAt.Format(time.RFC3339),
		SourcePlanID:    sourceID,
		SourcePlanTitle: p.SourceTitle,
		Days:            days,
	}
}

func newDayResponse(d *Day) dayResponse {
	blocks := make([]blockResponse, 0, len(d.Blocks))
	for i := range d.Blocks {
		blocks = append(blocks, newBlockResponse(&d.Blocks[i]))
	}

	return dayResponse{
		ID:         d.ID.String(),
		Label:      d.Label,
		OrderIndex: d.OrderIndex,
		Blocks:     blocks,
	}
}

func newBlockResponse(b *Block) blockResponse {
	movements := make([]blockMovementResponse, 0, len(b.Movements))
	for i := range b.Movements {
		movements = append(movements, newBlockMovementResponse(&b.Movements[i]))
	}

	return blockResponse{
		ID:          b.ID.String(),
		OrderIndex:  b.OrderIndex,
		Sets:        b.Sets,
		RestSeconds: b.RestSeconds,
		Notes:       b.Notes,
		Movements:   movements,
	}
}

func newBlockMovementResponse(bm *BlockMovement) blockMovementResponse {
	return blockMovementResponse{
		ID:              bm.ID.String(),
		MovementID:      bm.MovementID.String(),
		Name:            bm.Movement.Name,
		Category:        bm.Movement.Category,
		Reps:            bm.Reps,
		DurationSeconds: bm.DurationSeconds,
		LoadKg:          bm.LoadKg,
		OrderInBlock:    bm.OrderInBlock,
	}
}

type Handler struct {
	svc           *Service
	sharedLimiter *ratelimit.Limiter
}

func NewHandler(svc *Service) *Handler {
	return &Handler{svc: svc, sharedLimiter: ratelimit.New(sharedRateLimitMax, sharedRateLimitWindow)}
}

// List returns an athlete's plans, newest first, with the one in effect today marked.
//
//	@Summary		List an athlete's plans
//	@Description	Returns every plan for the athlete, newest start_date first. At most one plan has is_current true: the latest one whose start_date is today or earlier. A plan starting in the future is upcoming, not current, and if every plan starts in the future none is current. Each plan carries its day_labels in day order ([] for an empty plan) and its block_count: the numbered lines across all its days, where a superset counts once. Warm-up and cool-down blocks count too, until a rule for telling them apart is decided. Not paginated. An athlete with no plans yields an empty array; an athlete that belongs to another coach is reported as not found.
//	@Tags			plans
//	@Produce		json
//	@Security		BearerAuth
//	@Param			id	path		string	true	"Athlete ID"	format(uuid)
//	@Success		200	{object}	httpx.SuccessEnvelope{data=[]planSummaryResponse}
//	@Failure		401	{object}	httpx.UnauthorizedEnvelope
//	@Failure		404	{object}	httpx.NotFoundEnvelope
//	@Failure		500	{object}	httpx.InternalErrorEnvelope
//	@Router			/api/v1/athletes/{id}/plans [get]
func (h *Handler) List(c *gin.Context) {
	coachID, ok := tenant.CoachIDFromContext(c)
	if !ok {
		httpx.Error(c, http.StatusUnauthorized, httpx.CodeUnauthorized, httpx.MsgUnauthorized)
		return
	}

	athleteID, ok := httpx.PathUUID(c, paramAthleteID)
	if !ok {
		return
	}

	result, err := h.svc.List(c.Request.Context(), coachID, athleteID)
	if err != nil {
		writeServiceError(c, err)
		return
	}

	items := make([]planSummaryResponse, 0, len(result.Plans))
	for i := range result.Plans {
		p := &result.Plans[i]
		items = append(items, newPlanSummaryResponse(p, p.ID == result.CurrentID, result.Sizes[p.ID]))
	}

	httpx.OK(c, items)
}

// Current returns every athlete's current plan, for the home screen's rows.
//
//	@Summary		List the current plan of every athlete
//	@Description	Returns the current plan of each of the coach's athletes, private and public, in the plan list's summary shape (is_current is always true). The current plan is the latest one whose start_date is today or earlier; an athlete with no plan, or only future ones, is left out. Meant to sit next to GET /athletes: the client matches each summary to its athlete by athlete_id, in one request instead of one per athlete. Not paginated and not filtered: one coach's athletes make a small list.
//	@Tags			plans
//	@Produce		json
//	@Security		BearerAuth
//	@Success		200	{object}	httpx.SuccessEnvelope{data=[]planSummaryResponse}
//	@Failure		401	{object}	httpx.UnauthorizedEnvelope
//	@Failure		500	{object}	httpx.InternalErrorEnvelope
//	@Router			/api/v1/plans/current [get]
func (h *Handler) Current(c *gin.Context) {
	coachID, ok := tenant.CoachIDFromContext(c)
	if !ok {
		httpx.Error(c, http.StatusUnauthorized, httpx.CodeUnauthorized, httpx.MsgUnauthorized)
		return
	}

	result, err := h.svc.Current(c.Request.Context(), coachID)
	if err != nil {
		writeServiceError(c, err)
		return
	}

	items := make([]planSummaryResponse, 0, len(result.Plans))
	for i := range result.Plans {
		p := &result.Plans[i]
		items = append(items, newPlanSummaryResponse(p, true, result.Sizes[p.ID]))
	}

	httpx.OK(c, items)
}

// Get returns one plan with its whole day → block → movement tree, ordered for display.
//
//	@Summary		Get a plan with its days, blocks and movements
//	@Description	Returns the plan with its full nested tree in one response. source_plan_id and source_plan_title name the plan this one was copied from, both null when it wasn't a copy or the source was deleted. The tree: days ordered by order_index (at most 7), each day's blocks ordered by order_index, and each block's movements ordered by order_in_block with the movement library's name and category inlined. A block is the superset unit: a single movement and a superset have the same shape, differing only in the length of movements. Empty levels are empty arrays, never null. A plan whose athlete belongs to another coach is reported as not found.
//	@Tags			plans
//	@Produce		json
//	@Security		BearerAuth
//	@Param			id	path		string	true	"Plan ID"	format(uuid)
//	@Success		200	{object}	httpx.SuccessEnvelope{data=planDetailResponse}
//	@Failure		401	{object}	httpx.UnauthorizedEnvelope
//	@Failure		404	{object}	httpx.NotFoundEnvelope
//	@Failure		500	{object}	httpx.InternalErrorEnvelope
//	@Router			/api/v1/plans/{id} [get]
func (h *Handler) Get(c *gin.Context) {
	coachID, ok := tenant.CoachIDFromContext(c)
	if !ok {
		httpx.Error(c, http.StatusUnauthorized, httpx.CodeUnauthorized, httpx.MsgUnauthorized)
		return
	}

	planID, ok := httpx.PathUUID(c, paramPlanID)
	if !ok {
		return
	}

	p, err := h.svc.Get(c.Request.Context(), coachID, planID)
	if err != nil {
		writeServiceError(c, err)
		return
	}

	httpx.OK(c, newPlanDetailResponse(p))
}

// Create starts an empty plan for one of the authenticated coach's athletes.
//
//	@Summary		Create a plan, empty or as a copy
//	@Description	Creates a plan for the athlete. athlete_id, start_date (YYYY-MM-DD) and title are required, note is optional. Without source_plan_id the plan is empty: the response has an empty days array. With source_plan_id the plan is a copy of that plan's days, blocks and block movements (labels, order, sets, rest, notes, reps, duration and load_kg, movements deleted from the library since included); title, note and start_date still come from the request. The source can be any of the coach's athletes' plans; one the coach can't use is a 400 on source_plan_id. A copy's response is its full detail, and the copy names its source in source_plan_id and source_plan_title. An athlete that belongs to another coach is reported as not found.
//	@Tags			plans
//	@Accept			json
//	@Produce		json
//	@Security		BearerAuth
//	@Param			request	body		createRequest	true	"Plan details"
//	@Success		201		{object}	httpx.SuccessEnvelope{data=planDetailResponse}
//	@Failure		400		{object}	httpx.ValidationErrorEnvelope
//	@Failure		401		{object}	httpx.UnauthorizedEnvelope
//	@Failure		404		{object}	httpx.NotFoundEnvelope
//	@Failure		500		{object}	httpx.InternalErrorEnvelope
//	@Router			/api/v1/plans [post]
func (h *Handler) Create(c *gin.Context) {
	coachID, ok := tenant.CoachIDFromContext(c)
	if !ok {
		httpx.Error(c, http.StatusUnauthorized, httpx.CodeUnauthorized, httpx.MsgUnauthorized)
		return
	}

	var req createRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		httpx.ErrorFields(c, http.StatusBadRequest, httpx.CodeValidationFailed, httpx.MsgInvalidRequest, httpx.ValidationFields(err))
		return
	}

	created, err := h.svc.Create(c.Request.Context(), coachID, CreateInput(req))
	if err != nil {
		writeServiceError(c, err)
		return
	}

	httpx.Created(c, newPlanDetailResponse(created))
}

// Update changes a plan's title, note and start date.
//
//	@Summary		Update a plan
//	@Description	Replaces title, note and start_date under the same rules as create: an omitted note is cleared. The athlete can't change; giving a plan to another athlete is a copy. A new start_date can change which of the athlete's plans is current. The response is the plan detail with its days. A plan whose athlete belongs to another coach is reported as not found.
//	@Tags			plans
//	@Accept			json
//	@Produce		json
//	@Security		BearerAuth
//	@Param			id		path		string			true	"Plan ID"	format(uuid)
//	@Param			request	body		updateRequest	true	"Plan details"
//	@Success		200		{object}	httpx.SuccessEnvelope{data=planDetailResponse}
//	@Failure		400		{object}	httpx.ValidationErrorEnvelope
//	@Failure		401		{object}	httpx.UnauthorizedEnvelope
//	@Failure		404		{object}	httpx.NotFoundEnvelope
//	@Failure		500		{object}	httpx.InternalErrorEnvelope
//	@Router			/api/v1/plans/{id} [put]
func (h *Handler) Update(c *gin.Context) {
	coachID, ok := tenant.CoachIDFromContext(c)
	if !ok {
		httpx.Error(c, http.StatusUnauthorized, httpx.CodeUnauthorized, httpx.MsgUnauthorized)
		return
	}

	planID, ok := httpx.PathUUID(c, paramPlanID)
	if !ok {
		return
	}

	var req updateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		httpx.ErrorFields(c, http.StatusBadRequest, httpx.CodeValidationFailed, httpx.MsgInvalidRequest, httpx.ValidationFields(err))
		return
	}

	updated, err := h.svc.Update(c.Request.Context(), coachID, planID, UpdateInput(req))
	if err != nil {
		writeServiceError(c, err)
		return
	}

	httpx.OK(c, newPlanDetailResponse(updated))
}

// Delete removes a plan for good. Hard, not soft: nothing references plan rows (workout logs will
// snapshot the prescription, docs/adr/0018), and every row today is live, so adding deleted_at later needs no backfill.
//
//	@Summary		Delete a plan
//	@Description	Deletes the plan with its days, blocks and block movements; data is null on success. This can't be undone. A plan whose athlete belongs to another coach is reported as not found.
//	@Tags			plans
//	@Produce		json
//	@Security		BearerAuth
//	@Param			id	path		string	true	"Plan ID"	format(uuid)
//	@Success		200	{object}	httpx.NoContentEnvelope
//	@Failure		401	{object}	httpx.UnauthorizedEnvelope
//	@Failure		404	{object}	httpx.NotFoundEnvelope
//	@Failure		500	{object}	httpx.InternalErrorEnvelope
//	@Router			/api/v1/plans/{id} [delete]
func (h *Handler) Delete(c *gin.Context) {
	coachID, ok := tenant.CoachIDFromContext(c)
	if !ok {
		httpx.Error(c, http.StatusUnauthorized, httpx.CodeUnauthorized, httpx.MsgUnauthorized)
		return
	}

	planID, ok := httpx.PathUUID(c, paramPlanID)
	if !ok {
		return
	}

	if err := h.svc.Delete(c.Request.Context(), coachID, planID); err != nil {
		writeServiceError(c, err)
		return
	}

	httpx.NoContent(c)
}

// AddDay adds a training day to a plan, in one of its seven slots.
//
//	@Summary		Add a day to a plan
//	@Description	Adds a day to the plan. label must be one of A-G or day1-day7. order_index is the day's slot, 0-6: a plan holds at most 7 days, one per slot, so a slot outside 0-6 or one another day already uses is a 400 on order_index. The response is the new day with an empty blocks array. A plan whose athlete belongs to another coach is reported as not found.
//	@Tags			plans
//	@Accept			json
//	@Produce		json
//	@Security		BearerAuth
//	@Param			id		path		string			true	"Plan ID"	format(uuid)
//	@Param			request	body		addDayRequest	true	"Day details"
//	@Success		201		{object}	httpx.SuccessEnvelope{data=dayResponse}
//	@Failure		400		{object}	httpx.ValidationErrorEnvelope
//	@Failure		401		{object}	httpx.UnauthorizedEnvelope
//	@Failure		404		{object}	httpx.NotFoundEnvelope
//	@Failure		500		{object}	httpx.InternalErrorEnvelope
//	@Router			/api/v1/plans/{id}/days [post]
func (h *Handler) AddDay(c *gin.Context) {
	coachID, ok := tenant.CoachIDFromContext(c)
	if !ok {
		httpx.Error(c, http.StatusUnauthorized, httpx.CodeUnauthorized, httpx.MsgUnauthorized)
		return
	}

	planID, ok := httpx.PathUUID(c, paramPlanID)
	if !ok {
		return
	}

	var req addDayRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		httpx.ErrorFields(c, http.StatusBadRequest, httpx.CodeValidationFailed, httpx.MsgInvalidRequest, httpx.ValidationFields(err))
		return
	}

	created, err := h.svc.AddDay(c.Request.Context(), coachID, planID, AddDayInput(req))
	if err != nil {
		writeServiceError(c, err)
		return
	}

	httpx.Created(c, newDayResponse(created))
}

// AddBlock adds a block to a day; its movements are added separately, as one batch.
//
//	@Summary		Add a block to a day
//	@Description	Adds a block to the day. order_index (0-999) and sets (1-50) are required; rest_seconds (0-3600) and notes are optional. A block is the superset unit: add its movements, one or several, with the block movements endpoint. The response is the new block with an empty movements array. A day whose plan's athlete belongs to another coach is reported as not found.
//	@Tags			plans
//	@Accept			json
//	@Produce		json
//	@Security		BearerAuth
//	@Param			id		path		string			true	"Day ID"	format(uuid)
//	@Param			request	body		addBlockRequest	true	"Block details"
//	@Success		201		{object}	httpx.SuccessEnvelope{data=blockResponse}
//	@Failure		400		{object}	httpx.ValidationErrorEnvelope
//	@Failure		401		{object}	httpx.UnauthorizedEnvelope
//	@Failure		404		{object}	httpx.NotFoundEnvelope
//	@Failure		500		{object}	httpx.InternalErrorEnvelope
//	@Router			/api/v1/days/{id}/blocks [post]
func (h *Handler) AddBlock(c *gin.Context) {
	coachID, ok := tenant.CoachIDFromContext(c)
	if !ok {
		httpx.Error(c, http.StatusUnauthorized, httpx.CodeUnauthorized, httpx.MsgUnauthorized)
		return
	}

	dayID, ok := httpx.PathUUID(c, paramDayID)
	if !ok {
		return
	}

	var req addBlockRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		httpx.ErrorFields(c, http.StatusBadRequest, httpx.CodeValidationFailed, httpx.MsgInvalidRequest, httpx.ValidationFields(err))
		return
	}

	created, err := h.svc.AddBlock(c.Request.Context(), coachID, dayID, AddBlockInput(req))
	if err != nil {
		writeServiceError(c, err)
		return
	}

	httpx.Created(c, newBlockResponse(created))
}

// AddMovements adds one or more movements to a block in a single all-or-nothing call, so a superset is never half-created.
//
//	@Summary		Add movements to a block
//	@Description	Adds every movement in the array to the block, or none of them. Send two or more to build a superset in one call. Each entry needs movement_id and order_in_block (0-999); reps (1-1000), duration_seconds (1-14400) and load_kg (the weight in kg, 0.01-500, stored to two decimals) are optional. Every movement_id must be in the coach's library: their own movements or a universal one. A movement that isn't, or any other invalid entry, rejects the whole batch with a 400 whose fields are keyed by array position, e.g. "[1].movement_id". The response lists the created movements with their library name and category. A block whose plan's athlete belongs to another coach is reported as not found.
//	@Tags			plans
//	@Accept			json
//	@Produce		json
//	@Security		BearerAuth
//	@Param			id		path		string					true	"Block ID"	format(uuid)
//	@Param			request	body		[]addMovementRequest	true	"Movements to add, in one batch"
//	@Success		201		{object}	httpx.SuccessEnvelope{data=[]blockMovementResponse}
//	@Failure		400		{object}	httpx.ValidationErrorEnvelope
//	@Failure		401		{object}	httpx.UnauthorizedEnvelope
//	@Failure		404		{object}	httpx.NotFoundEnvelope
//	@Failure		500		{object}	httpx.InternalErrorEnvelope
//	@Router			/api/v1/blocks/{id}/movements [post]
func (h *Handler) AddMovements(c *gin.Context) {
	coachID, ok := tenant.CoachIDFromContext(c)
	if !ok {
		httpx.Error(c, http.StatusUnauthorized, httpx.CodeUnauthorized, httpx.MsgUnauthorized)
		return
	}

	blockID, ok := httpx.PathUUID(c, paramBlockID)
	if !ok {
		return
	}

	var req []addMovementRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		httpx.ErrorFields(c, http.StatusBadRequest, httpx.CodeValidationFailed, httpx.MsgInvalidRequest, httpx.ValidationFields(err))
		return
	}

	inputs := make([]AddMovementInput, 0, len(req))
	for _, r := range req {
		inputs = append(inputs, AddMovementInput(r))
	}

	created, err := h.svc.AddMovements(c.Request.Context(), coachID, blockID, inputs)
	if err != nil {
		writeServiceError(c, err)
		return
	}

	items := make([]blockMovementResponse, 0, len(created))
	for i := range created {
		items = append(items, newBlockMovementResponse(&created[i]))
	}

	httpx.Created(c, items)
}

// SaveDay replaces a day's blocks with the builder's whole draft in one request.
//
//	@Summary		Save a day: replace its blocks
//	@Description	Replaces every block of the day with the blocks in the array, in one transaction: all of them are saved, or none and the day is unchanged. Order comes from array position, for blocks and for each block's movements. An empty array clears the day. A block needs sets (1-50) and at least one movement (at most 10); rest_seconds (0-3600) and notes are optional. Each movement needs movement_id; reps (1-1000), duration_seconds (1-14400) and load_kg (the weight in kg, 0.01-500, stored to two decimals) are optional. A movement must be in the coach's library, own or universal, or already used in this day (a movement deleted from the library since still saves). At most 40 blocks. Errors are reported together, keyed by position, e.g. "[2].sets" or "[2].movements[1].movement_id". Block and block movement ids are new on every save, so a client must not hold on to them. Two saves of the same day at once: the later one wins whole. The response is the saved day in the plan detail's day shape. A day whose plan's athlete belongs to another coach is reported as not found.
//	@Tags			plans
//	@Accept			json
//	@Produce		json
//	@Security		BearerAuth
//	@Param			id		path		string				true	"Day ID"	format(uuid)
//	@Param			request	body		[]saveBlockRequest	true	"The day's blocks, in order"
//	@Success		200		{object}	httpx.SuccessEnvelope{data=dayResponse}
//	@Failure		400		{object}	httpx.ValidationErrorEnvelope
//	@Failure		401		{object}	httpx.UnauthorizedEnvelope
//	@Failure		404		{object}	httpx.NotFoundEnvelope
//	@Failure		500		{object}	httpx.InternalErrorEnvelope
//	@Router			/api/v1/days/{id}/blocks [put]
func (h *Handler) SaveDay(c *gin.Context) {
	coachID, ok := tenant.CoachIDFromContext(c)
	if !ok {
		httpx.Error(c, http.StatusUnauthorized, httpx.CodeUnauthorized, httpx.MsgUnauthorized)
		return
	}

	dayID, ok := httpx.PathUUID(c, paramDayID)
	if !ok {
		return
	}

	var req []saveBlockRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		httpx.ErrorFields(c, http.StatusBadRequest, httpx.CodeValidationFailed, httpx.MsgInvalidRequest, httpx.ValidationFields(err))
		return
	}

	inputs := make([]SaveBlockInput, 0, len(req))
	for _, b := range req {
		movements := make([]SaveMovementInput, 0, len(b.Movements))
		for _, m := range b.Movements {
			movements = append(movements, SaveMovementInput(m))
		}
		inputs = append(inputs, SaveBlockInput{Sets: b.Sets, RestSeconds: b.RestSeconds, Notes: b.Notes, Movements: movements})
	}

	saved, err := h.svc.SaveDay(c.Request.Context(), coachID, dayID, inputs)
	if err != nil {
		writeServiceError(c, err)
		return
	}

	httpx.OK(c, newDayResponse(saved))
}

// DeleteDay removes a day and its blocks from a plan.
//
//	@Summary		Delete a day
//	@Description	Deletes the day and its blocks; data is null on success. The plan's other days keep their labels and order_index slots; nothing is renumbered. A day whose plan's athlete belongs to another coach is reported as not found.
//	@Tags			plans
//	@Produce		json
//	@Security		BearerAuth
//	@Param			id	path		string	true	"Day ID"	format(uuid)
//	@Success		200	{object}	httpx.NoContentEnvelope
//	@Failure		401	{object}	httpx.UnauthorizedEnvelope
//	@Failure		404	{object}	httpx.NotFoundEnvelope
//	@Failure		500	{object}	httpx.InternalErrorEnvelope
//	@Router			/api/v1/days/{id} [delete]
func (h *Handler) DeleteDay(c *gin.Context) {
	coachID, ok := tenant.CoachIDFromContext(c)
	if !ok {
		httpx.Error(c, http.StatusUnauthorized, httpx.CodeUnauthorized, httpx.MsgUnauthorized)
		return
	}

	dayID, ok := httpx.PathUUID(c, paramDayID)
	if !ok {
		return
	}

	if err := h.svc.DeleteDay(c.Request.Context(), coachID, dayID); err != nil {
		writeServiceError(c, err)
		return
	}

	httpx.NoContent(c)
}

// Share replaces the plan's share link with a new one.
//
//	@Summary		Share a plan
//	@Description	Gives the plan a new share token that works for 30 days, and returns it with its expiry. Every call makes a new token, so the plan's previous link stops working at once: a plan has at most one live link. The client builds the link from its own origin as /p/<token>. A plan whose athlete belongs to another coach is reported as not found.
//	@Tags			plans
//	@Produce		json
//	@Security		BearerAuth
//	@Param			id	path		string	true	"Plan ID"	format(uuid)
//	@Success		201	{object}	httpx.SuccessEnvelope{data=shareResponse}
//	@Failure		400	{object}	httpx.ValidationErrorEnvelope
//	@Failure		401	{object}	httpx.UnauthorizedEnvelope
//	@Failure		404	{object}	httpx.NotFoundEnvelope
//	@Failure		500	{object}	httpx.InternalErrorEnvelope
//	@Router			/api/v1/plans/{id}/share [post]
func (h *Handler) Share(c *gin.Context) {
	coachID, ok := tenant.CoachIDFromContext(c)
	if !ok {
		httpx.Error(c, http.StatusUnauthorized, httpx.CodeUnauthorized, httpx.MsgUnauthorized)
		return
	}

	planID, ok := httpx.PathUUID(c, paramPlanID)
	if !ok {
		return
	}

	link, err := h.svc.Share(c.Request.Context(), coachID, planID)
	if err != nil {
		writeServiceError(c, err)
		return
	}

	httpx.Created(c, shareResponse{Token: link.Token, ExpiresAt: link.ExpiresAt.UTC().Format(time.RFC3339)})
}

// MovementHistory tells the builder's search what the athlete was last given of each movement elsewhere.
//
//	@Summary		List an athlete's last prescription of each movement
//	@Description	For every movement used in the plan's athlete's other plans (past, future and copied ones), returns its last prescription: from the plan with the latest start_date (then the latest created), the last line using it in day, block and movement order. sets is the block's, shared by a superset; reps, duration_seconds and load_kg are the movement's own. The plan itself is left out. One row per movement, not paginated: it grows with the athlete's distinct movements, not with their plan count. An athlete with no other plans yields an empty array. A plan whose athlete belongs to another coach is reported as not found.
//	@Tags			plans
//	@Produce		json
//	@Security		BearerAuth
//	@Param			id	path		string	true	"Plan ID"	format(uuid)
//	@Success		200	{object}	httpx.SuccessEnvelope{data=[]movementHistoryResponse}
//	@Failure		400	{object}	httpx.ValidationErrorEnvelope
//	@Failure		401	{object}	httpx.UnauthorizedEnvelope
//	@Failure		404	{object}	httpx.NotFoundEnvelope
//	@Failure		500	{object}	httpx.InternalErrorEnvelope
//	@Router			/api/v1/plans/{id}/movement-history [get]
func (h *Handler) MovementHistory(c *gin.Context) {
	coachID, ok := tenant.CoachIDFromContext(c)
	if !ok {
		httpx.Error(c, http.StatusUnauthorized, httpx.CodeUnauthorized, httpx.MsgUnauthorized)
		return
	}

	planID, ok := httpx.PathUUID(c, paramPlanID)
	if !ok {
		return
	}

	uses, err := h.svc.MovementHistory(c.Request.Context(), coachID, planID)
	if err != nil {
		writeServiceError(c, err)
		return
	}

	items := make([]movementHistoryResponse, 0, len(uses))
	for _, u := range uses {
		items = append(items, movementHistoryResponse{
			MovementID:      u.MovementID.String(),
			PlanID:          u.PlanID.String(),
			PlanTitle:       u.PlanTitle,
			StartDate:       u.StartDate.Format(time.DateOnly),
			Sets:            u.Sets,
			Reps:            u.Reps,
			DurationSeconds: u.DurationSeconds,
			LoadKg:          u.LoadKg,
		})
	}

	httpx.OK(c, items)
}

// Shared is the athlete's view of a plan through its share link, with no login.
//
//	@Summary		Read a shared plan
//	@Description	Needs no auth: the share token is the access. status is active while the link works: the response carries the coach's name and phone, the athlete's name, the plan's title, note, start_date and days in the plan detail's shape, and the athlete's latest measurement as of now (null if they have none). Once the link has expired, status is expired, athlete, plan and latest_measurement are null, and the coach is still named so the athlete knows whom to ask for a new link. A token that was replaced by a newer share, never existed, or belongs to a deleted plan or athlete is a 404. Rate-limited per IP. Sent with X-Robots-Tag: noindex.
//	@Tags			plans
//	@Produce		json
//	@Param			token	path		string	true	"Share token"
//	@Success		200		{object}	httpx.SuccessEnvelope{data=sharedPlanResponse}
//	@Header			200		{string}	X-Robots-Tag	"noindex"
//	@Failure		404		{object}	httpx.NotFoundEnvelope
//	@Failure		429		{object}	httpx.RateLimitedEnvelope
//	@Failure		500		{object}	httpx.InternalErrorEnvelope
//	@Router			/api/v1/public/plans/{token} [get]
func (h *Handler) Shared(c *gin.Context) {
	c.Header("X-Robots-Tag", "noindex")

	if !h.sharedLimiter.Allow(c.ClientIP()) {
		httpx.Error(c, http.StatusTooManyRequests, httpx.CodeRateLimited, httpx.MsgTooManyRequests)
		return
	}

	shared, err := h.svc.Shared(c.Request.Context(), c.Param(paramShareToken))
	if err != nil {
		writeServiceError(c, err)
		return
	}

	httpx.OK(c, newSharedPlanResponse(shared))
}

// writeServiceError hides unexpected errors behind a generic 500; the detail belongs in logs.
func writeServiceError(c *gin.Context, err error) {
	var verr *ValidationError
	if errors.As(err, &verr) {
		httpx.ErrorFields(c, http.StatusBadRequest, httpx.CodeValidationFailed, httpx.MsgInvalidRequest, verr.Fields)
		return
	}

	if errors.Is(err, ErrNoMovements) {
		httpx.Error(c, http.StatusBadRequest, httpx.CodeValidationFailed, msgNoMovements)
		return
	}

	if errors.Is(err, ErrTooManyBlocks) {
		httpx.Error(c, http.StatusBadRequest, httpx.CodeValidationFailed, fmt.Sprintf(msgTooMany, maxBlocksPerDay))
		return
	}

	if errors.Is(err, athlete.ErrNotFound) || errors.Is(err, ErrNotFound) {
		httpx.Error(c, http.StatusNotFound, httpx.CodeNotFound, httpx.MsgNotFound)
		return
	}

	httpx.InternalError(c, err)
}
