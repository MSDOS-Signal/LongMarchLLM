package main

import (
	"log"
	"os"

	"LongMarchLLM/handlers"
	"LongMarchLLM/middleware"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

func main() {
	// Configuration
	// GLM (智谱AI) API 配置
	glmApiKey := getEnv("GLM_API_KEY", "2be068073af645ab97687437aab9951a.i6VhfEp51k14iQ5D")
	// 使用免费模型 GLM-4-Flash
	defaultModel := getEnv("DEFAULT_MODEL", "glm-4-flash")
	serverPort := getEnv("SERVER_PORT", "8080")

	// 智谱AI API 基础URL（兼容OpenAI格式）
	glmBaseURL := getEnv("GLM_BASE_URL", "https://open.bigmodel.cn/api/paas/v4")

	// Initialize handlers
	statsHandler := handlers.NewStatsHandler()
	chatHandler := handlers.NewChatHandler(glmBaseURL, glmApiKey, defaultModel, statsHandler)
	modelsHandler := handlers.NewModelsHandler(glmBaseURL, glmApiKey, defaultModel)

	// Initialize router
	r := gin.Default()

	// CORS middleware
	r.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"*"},
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Accept", "Authorization"},
		ExposeHeaders:    []string{"Content-Length"},
		AllowCredentials: true,
	}))

	// Public routes (no auth required)
	r.GET("/health", modelsHandler.HealthCheck)
	r.GET("/stats", statsHandler.Stats)

	// Protected routes (auth required)
	api := r.Group("/v1")
	api.Use(middleware.AuthMiddleware(glmApiKey))
	{
		api.POST("/chat/completions", chatHandler.ChatCompletions)
		api.GET("/models", modelsHandler.ListModels)
	}

	// Start server
	addr := ":" + serverPort
	log.Printf("LongMarchLLM proxy server starting on %s", addr)
	log.Printf("GLM API target: %s", glmBaseURL)
	if err := r.Run(addr); err != nil {
		log.Fatalf("Failed to start server: %v", err)
	}
}

func getEnv(key, defaultValue string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return defaultValue
}
