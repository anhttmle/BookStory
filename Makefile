# BookStory — deployment & local serve

PORT ?= 5173
NPX  := npx
STACK := node scripts/run-stack.mjs

.PHONY: help install setup stt-setup build test deploy dev server preview

help: ## List targets
	@grep -E '^[a-zA-Z0-9_-]+:.*##' $(MAKEFILE_LIST) | sed 's/Makefile://' | awk 'BEGIN {FS = ":.*## "}; {printf "  %-10s %s\n", $$1, $$2}'

install: ## Install dependencies (npm ci)
	npm ci

setup: ## Add admin credentials to .env if missing
	npm run setup

stt-setup: ## Download the Gipformer speech model (~72 MB)
	npm run stt:setup

build: ## Type-check and build production assets to dist/
	npm run build

test: ## Run backend tests
	npm test

deploy: ## Serve the app and backend on PORT (fails if port is in use)
	$(STACK) $(NPX) vite --port $(PORT) --strictPort

dev: ## Development server and backend (npm run dev)
	$(STACK) npm run dev

server: ## Run only the backend
	npm run server

preview: build ## Serve the production build from dist/ with the backend
	$(STACK) $(NPX) vite preview --port $(PORT) --strictPort --host 0.0.0.0
