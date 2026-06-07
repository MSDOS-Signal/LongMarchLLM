package handlers

import (
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

type StatsHandler struct {
	startTime       time.Time
	mu              sync.RWMutex
	requests        int
	errors          int
	// Conversation analytics
	totalConversations int
	totalUserMessages  int
	totalAIMessages    int
	avgResponseTime    float64
	lastResponseTime   float64
	peakQPS            float64
	peakQPSMinute      string
	// Request history for charts
	requestHistory   []RequestHistoryPoint
}

type RequestHistoryPoint struct {
	Time     string `json:"time"`
	Requests int    `json:"requests"`
}

type StatsResponse struct {
	StartTime          string                  `json:"start_time"`
	Uptime             string                  `json:"uptime"`
	TotalRequests      int                     `json:"total_requests"`
	Errors             int                     `json:"errors"`
	APIEndpoints       []string                `json:"api_endpoints"`
	// Conversation analytics
	TotalConversations int                   `json:"total_conversations"`
	TotalUserMessages  int                   `json:"total_user_messages"`
	TotalAIMessages    int                   `json:"total_ai_messages"`
	AvgResponseTime    float64               `json:"avg_response_time"`
	LastResponseTime   float64               `json:"last_response_time"`
	PeakQPS            float64               `json:"peak_qps"`
	PeakQPSMinute      string                `json:"peak_qps_minute"`
	RequestHistory     []RequestHistoryPoint `json:"request_history"`
}

func NewStatsHandler() *StatsHandler {
	return &StatsHandler{
		startTime:      time.Now(),
		requestHistory: make([]RequestHistoryPoint, 0, 60),
	}
}

func (h *StatsHandler) RecordRequest() {
	h.mu.Lock()
	h.requests++
	now := time.Now().Format("15:04")
	// Update request history
	found := false
	for i := range h.requestHistory {
		if h.requestHistory[i].Time == now {
			h.requestHistory[i].Requests++
			found = true
			break
		}
	}
	if !found {
		h.requestHistory = append(h.requestHistory, RequestHistoryPoint{
			Time: now, Requests: 1,
		})
		if len(h.requestHistory) > 60 {
			h.requestHistory = h.requestHistory[1:]
		}
	}
	// Track peak QPS
	pm := h.requestHistory[len(h.requestHistory)-1].Requests
	if float64(pm) > h.peakQPS {
		h.peakQPS = float64(pm)
		h.peakQPSMinute = now
	}
	h.mu.Unlock()
}

func (h *StatsHandler) RecordError() {
	h.mu.Lock()
	h.errors++
	h.mu.Unlock()
}

func (h *StatsHandler) RecordUserMessage() {
	h.mu.Lock()
	h.totalUserMessages++
	h.mu.Unlock()
}

func (h *StatsHandler) RecordAIMessage() {
	h.mu.Lock()
	h.totalAIMessages++
	h.totalConversations++
	h.mu.Unlock()
}

func (h *StatsHandler) RecordResponseTime(duration float64) {
	h.mu.Lock()
	h.lastResponseTime = duration
	// totalAIMessages is already incremented by RecordAIMessage() before this is called
	if h.totalAIMessages > 0 {
		h.avgResponseTime = (h.avgResponseTime*float64(h.totalAIMessages-1) + duration) / float64(h.totalAIMessages)
	} else {
		h.avgResponseTime = duration
	}
	h.mu.Unlock()
}

func (h *StatsHandler) GetStats() StatsResponse {
	h.mu.RLock()
	defer h.mu.RUnlock()

	uptime := time.Since(h.startTime)

	return StatsResponse{
		StartTime:          h.startTime.Format("2006-01-02 15:04:05"),
		Uptime:             uptime.Truncate(time.Second).String(),
		TotalRequests:      h.requests,
		Errors:             h.errors,
		APIEndpoints:       []string{
			"POST /v1/chat/completions",
			"GET /v1/models",
			"GET /health",
			"GET /stats",
		},
		TotalConversations: h.totalConversations,
		TotalUserMessages:  h.totalUserMessages,
		TotalAIMessages:    h.totalAIMessages,
		AvgResponseTime:    h.avgResponseTime,
		LastResponseTime:   h.lastResponseTime,
		PeakQPS:            h.peakQPS,
		PeakQPSMinute:      h.peakQPSMinute,
		RequestHistory:     h.requestHistory,
	}
}

func (h *StatsHandler) Stats(c *gin.Context) {
	c.JSON(http.StatusOK, h.GetStats())
}
