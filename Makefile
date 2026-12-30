# BookStory — deployment & local serve

PORT ?= 5173
NPX  := npx

.PHONY: help install build deploy dev preview

help: ## List targets
	@grep -E '^[a-zA-Z0-9_-]+:.*##' $(MAKEFILE_LIST) | sed 's/Makefile://' | awk 'BEGIN {FS = ":.*## "}; {printf "  %-10s %s\n", $$1, $$2}'

install: ## Install dependencies (npm ci)
	npm ci

build: ## Type-check and build production assets to dist/
	npm run build

deploy: ## Serve the app on PORT (fails if port is in use)
	$(NPX) vite --port $(PORT) --strictPort

dev: ## Development server (npm run dev)
	npm run dev

preview: build ## Serve the production build from dist/
	$(NPX) vite preview --port $(PORT) --strictPort --host 0.0.0.0