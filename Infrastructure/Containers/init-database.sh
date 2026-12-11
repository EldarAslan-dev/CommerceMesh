#!/bin/sh
set -eu
psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -v ON_ERROR_STOP=1 <<'SQL'
\getenv mesh_user APP_DB_USER
\getenv mesh_password APP_DB_PASSWORD
\getenv mesh_database POSTGRES_DB
CREATE ROLE :"mesh_user" LOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB PASSWORD :'mesh_password';
ALTER DATABASE :"mesh_database" OWNER TO :"mesh_user";
REVOKE CONNECT ON DATABASE :"mesh_database" FROM PUBLIC;
SQL
