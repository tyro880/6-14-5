export const BUILD_STATUSES: readonly string[] = ['queued', 'running', 'success', 'failure', 'cancelled'];
export const PROVIDERS: readonly string[] = ['github', 'gitlab', 'jenkins', 'gitee', 'bitbucket'];
export const TEST_STATUSES: readonly string[] = ['passed', 'failed', 'skipped', 'errored'];
export const LOG_LEVELS: readonly string[] = ['info', 'warn', 'error', 'debug'];

export const FLAKY_DETECTION = {
  MIN_RUNS: 15,
  ANALYSIS_WINDOW_DAYS: 14,
  MAX_LOOKBACK_RUNS: 50,
  FLAKY_LOWER_BOUND: 0.10,
  FLAKY_UPPER_BOUND: 0.90,
  SCORE_THRESHOLD: 0.4,
  RESOLUTION_PASS_RATE: 0.95,
  RESOLUTION_RUN_COUNT: 20,
  CONFIDENCE_LEVEL: 0.90,
  MAX_BURST_RATIO: 0.6,
} as const;

export const LOG_AGGREGATION = {
  BATCH_SIZE: 500,
  MAX_SEARCH_RESULTS: 1000,
  TTL_DAYS: 30,
  VIRTUAL_SCROLL_BUFFER: 50,
  MAX_CLIENT_BUFFER: 5000,
  PAGE_SIZE: 500,
} as const;

export const WEBSOCKET = {
  RECONNECT_INTERVAL_MS: 1000,
  MAX_RECONNECT_INTERVAL_MS: 10000,
  PING_INTERVAL_MS: 10000,
  PONG_TIMEOUT_MS: 3000,
} as const;

export const BOTTLENECK_ANALYSIS = {
  MIN_SAMPLES: 10,
  PERCENTILES: [50, 75, 90, 95, 99] as readonly number[],
  LOOKBACK_DAYS: 30,
  SLOW_THRESHOLD_PERCENTILE: 90,
  TREND_CHANGE_THRESHOLD: 0.10,
} as const;

export const ALERT_ROUTING = {
  MAX_RETRIES: 3,
  RETRY_DELAY_MS: 5000,
  DELIVERY_TIMEOUT_MS: 30000,
  DELIVERY_TTL_DAYS: 30,
} as const;
