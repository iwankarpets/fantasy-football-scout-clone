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

FULL   = -f docker-compose.yml
FULL_M = -f docker-compose.yml -f docker-compose.migrate.yml
SERVICES = ingestion user analytics notification

.PHONY: stack-migrate stack-up stack-down stack-logs

stack-migrate:
	docker compose $(FULL_M) build
	for s in $(SERVICES); do \
		docker compose $(FULL_M) run --rm migrate-$$s || exit 1; \
	done

stack-up: stack-migrate
	docker compose $(FULL) up -d --build

stack-down:
	docker compose $(FULL) down

stack-logs:
	docker compose $(FULL) logs -f $(s)


