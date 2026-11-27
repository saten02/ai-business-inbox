/**
 * Shared Redis connection options for BullMQ.
 * Returns null when Redis is not configured so the API can stay online.
 * Upstash and other TLS Redis hosts should use rediss:// in REDIS_URL.
 */
const getRedisConnection = () => {
  if (process.env.REDIS_URL) {
    let url = process.env.REDIS_URL.trim();

    // Allow pasting a redis-cli command; extract the -u URL if present.
    const cliMatch = url.match(/-u\s+(\S+)/);
    if (cliMatch) {
      url = cliMatch[1];
    }

    // Upstash requires TLS; upgrade redis:// to rediss:// for known hosts.
    if (
      url.startsWith("redis://") &&
      /upstash\.io/i.test(url)
    ) {
      url = `rediss://${url.slice("redis://".length)}`;
    }

    return { url };
  }

  const host = process.env.REDIS_HOST;
  const port = process.env.REDIS_PORT
    ? Number(process.env.REDIS_PORT)
    : 6379;

  if (!host) {
    return null;
  }

  const connection = { host, port };

  if (process.env.REDIS_PASSWORD) {
    connection.password = process.env.REDIS_PASSWORD;
  }

  if (process.env.REDIS_TLS === "true" || /upstash\.io/i.test(host)) {
    connection.tls = {};
  }

  return connection;
};

module.exports = {
  getRedisConnection,
};
