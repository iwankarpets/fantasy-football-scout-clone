COMPOSE = docker compose -f infra/docker-compose.yml

.PHONY: up down logs build migrate test lint psql

up:        
	$(COMPOSE) up -d

down:
	$(COMPOSE) down

logs:      
	$(COMPOSE) logs -f $(s)

build:
	npm run build

migrate:   
	npm run migration:run --workspaces --if-present

test:
	npm test

lint:
	npm run lint

psql: 
	$(COMPOSE) exec postgres psql -U $${POSTGRES_USER:-postgres} $(db)