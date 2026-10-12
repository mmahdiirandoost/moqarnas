-- PostgreSQL initialization script
-- Runs automatically when the database container is first created.

-- Create extensions useful for the platform
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";   -- Enables fast LIKE/ILIKE searches

-- The Django migrations handle all table creation.
-- This file is for extensions and any manual setup only.

-- Optional: create a read-only reporting user
-- CREATE USER reporter WITH PASSWORD 'reporterpass';
-- GRANT CONNECT ON DATABASE renovation_db TO reporter;
-- GRANT USAGE ON SCHEMA public TO reporter;
-- GRANT SELECT ON ALL TABLES IN SCHEMA public TO reporter;
-- ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO reporter;
