type LogLevel = 'info' | 'warn' | 'error';

function emitLog(level: LogLevel, message: string, context?: Record<string, unknown>) {
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    service: 'offertrust-api',
    message,
    ...(context || {}),
  };
  const line = JSON.stringify(payload);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (message: string, context?: Record<string, unknown>) => emitLog('info', message, context),
  warn: (message: string, context?: Record<string, unknown>) => emitLog('warn', message, context),
  error: (message: string, context?: Record<string, unknown>) => emitLog('error', message, context),
};
