package handlers

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
)

// ModelsHandler handles model listing and health checks
type ModelsHandler struct {
	BaseURL      string
	ApiKey       string
	DefaultModel string
	HTTPClient   *http.Client
}

// NewModelsHandler creates a new ModelsHandler
func NewModelsHandler(baseURL, apiKey, defaultModel string) *ModelsHandler {
	return &ModelsHandler{
		BaseURL:      baseURL,
		ApiKey:       apiKey,
		DefaultModel: defaultModel,
		HTTPClient:   &http.Client{Timeout: 5 * time.Second},
	}
}

// ListModels returns available GLM models
func (h *ModelsHandler) ListModels(c *gin.Context) {
	// 返回可用的GLM模型列表
	models := []map[string]interface{}{
		{
			"id":       "glm-4-flash",
			"object":   "model",
			"created":  1700000000,
			"owned_by": "zhipuai",
		},
		{
			"id":       "glm-4",
			"object":   "model",
			"created":  1700000000,
			"owned_by": "zhipuai",
		},
		{
			"id":       "glm-4-plus",
			"object":   "model",
			"created":  1700000000,
			"owned_by": "zhipuai",
		},
		{
			"id":       "cogview-4",
			"object":   "model",
			"created":  1700000000,
			"owned_by": "zhipuai",
		},
	}

	c.JSON(http.StatusOK, gin.H{
		"object": "list",
		"data":   models,
	})
}

// HealthCheck returns service health status
func (h *ModelsHandler) HealthCheck(c *gin.Context) {
	// Only check if the local server is running, not external API availability
	// External API may be temporarily unavailable but the server itself is fine
	c.JSON(http.StatusOK, gin.H{
		"status": "healthy",
		"glm_api": gin.H{
			"url":   h.BaseURL,
			"model": h.DefaultModel,
		},
	})
}
