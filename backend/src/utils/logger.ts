type LogDetails = Record<string, unknown>;

function write(level: 'error' | 'info', message: string, details?: LogDetails): void {
  const entry = {
    level,
    message,
    timestamp: new Date().toISOString(),
    ...details,
  };

  if (level === 'error') {
    console.error(JSON.stringify(entry));
    return;
  }

  console.log(JSON.stringify(entry));
}

export const logger = {
  error(message: string, details?: LogDetails): void {
    write('error', message, details);
  },
  info(message: string, details?: LogDetails): void {
    write('info', message, details);
  },
};
