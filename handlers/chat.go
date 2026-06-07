package handlers

import (
	"bufio"
	"bytes"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
)

// ChatHandler handles chat completions by proxying to GLM API
type ChatHandler struct {
	BaseURL      string
	ApiKey       string
	DefaultModel string
	HTTPClient   *http.Client
	Stats        *StatsHandler
}

// NewChatHandler creates a new ChatHandler
func NewChatHandler(baseURL, apiKey, defaultModel string, stats *StatsHandler) *ChatHandler {
	return &ChatHandler{
		BaseURL:      baseURL,
		ApiKey:       apiKey,
		DefaultModel: defaultModel,
		HTTPClient:   &http.Client{},
		Stats:        stats,
	}
}

// ChatCompletions proxies /v1/chat/completions to GLM API
func (h *ChatHandler) ChatCompletions(c *gin.Context) {
	if h.Stats != nil {
		h.Stats.RecordRequest()
	}

	startTime := time.Now()

	// Read request body
	bodyBytes, err := io.ReadAll(c.Request.Body)
	if err != nil {
		log.Printf("Error reading request body: %v", err)
		if h.Stats != nil {
			h.Stats.RecordError()
		}
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request body"})
		return
	}

	// Parse and ensure model is set, count messages
	var reqBody map[string]interface{}
	var userMessages int = 1 // the new message being sent
	if err := json.Unmarshal(bodyBytes, &reqBody); err == nil {
		// If no model specified, use default
		if _, ok := reqBody["model"]; !ok {
			reqBody["model"] = h.DefaultModel
		}
		// Count user messages from conversation history (used later for metrics)
		if msgs, ok := reqBody["messages"].([]interface{}); ok {
			userMessages = len(msgs) + 1 // +1 for the new message
		}
		bodyBytes, _ = json.Marshal(reqBody)
	}

	// Create request to GLM API
	req, err := http.NewRequestWithContext(
		c.Request.Context(),
		c.Request.Method,
		h.BaseURL+"/chat/completions",
		bytes.NewReader(bodyBytes),
	)
	if err != nil {
		log.Printf("Error creating request: %v", err)
		if h.Stats != nil {
			h.Stats.RecordError()
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// Set headers
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+h.ApiKey)

	// Forward the request
	resp, err := h.HTTPClient.Do(req)
	if err != nil {
		log.Printf("Error forwarding request to GLM API: %v", err)
		if h.Stats != nil {
			h.Stats.RecordError()
		}
		c.JSON(http.StatusBadGateway, gin.H{"error": "Failed to connect to GLM API"})
		return
	}
	defer resp.Body.Close()

	// Copy response headers
	c.Header("Content-Type", resp.Header.Get("Content-Type"))
	c.Status(resp.StatusCode)

	// Stream response body back to client using SSE event-by-event forwarding
	c.Writer.Header().Set("Content-Type", "text/event-stream")
	c.Writer.Header().Set("Cache-Control", "no-cache")
	c.Writer.Header().Set("Connection", "keep-alive")
	c.Writer.Header().Set("X-Accel-Buffering", "no")
	c.Writer.WriteHeaderNow()

	scanner := bufio.NewScanner(resp.Body)
	// Increase buffer size for long SSE lines
	scanner.Buffer(make([]byte, 1024*1024), 1024*1024)

	for scanner.Scan() {
		line := scanner.Bytes()
		// Send the SSE line with newline
		c.Writer.Write(append(line, '\n'))
		c.Writer.Flush()
	}

	if scanErr := scanner.Err(); scanErr != nil && scanErr != io.EOF {
		log.Printf("Stream scan error: %v", scanErr)
	}

	// Record conversation metrics (only after successful response)
	if h.Stats != nil {
		// Count messages from the accumulated response for metrics
		h.Stats.RecordAIMessage()
		for i := 0; i < userMessages; i++ {
			h.Stats.RecordUserMessage()
		}

		// Record response time
		elapsed := time.Since(startTime).Seconds()
		h.Stats.RecordResponseTime(elapsed)
	}
}
