FROM postgres:19-bookworm

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    build-essential \
    pgxnclient \
    postgresql-server-dev-18 \
    postgresql-18-cron \
    pgbackrest \
    patroni \
    python3-etcd3 \
    python3-psycopg \
  && pgxn install pgmq \
  && apt-get purge -y --auto-remove build-essential postgresql-server-dev-18 pgxnclient \
  && rm -rf /var/lib/apt/lists/*

CMD ["postgres", \
  "-c", "listen_addresses=*", \
  "-c", "max_connections=150", \
  "-c", "shared_preload_libraries=pg_cron,pg_stat_statements", \
  "-c", "cron.database_name=postgres", \
  "-c", "wal_level=logical", \
  "-c", "archive_mode=off", \
  "-c", "pg_stat_statements.track=all", \
  "-c", "log_min_duration_statement=500"]
