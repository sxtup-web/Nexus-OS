interface LogEntry {
  timestamp?: string;
  requestId?: string;
  missionId?: string;
  executionId?: string;
  endpoint?: string;
  duration?: number;
  httpCode?: number;
  status?: string;
  message?: string;
  [key: string]: any;
}

export class Logger {
  static debugMode = process.env.DEBUG_TRANSPORT === 'true';

  static log(entry: LogEntry) {
    if (!this.debugMode) return;
    
    const formatted: LogEntry = {
      timestamp: new Date().toISOString(),
      ...entry,
    };
    
    console.log(JSON.stringify(formatted));
  }

  static info(message: string, context?: Omit<LogEntry, 'message'>) {
    this.log({ message, status: 'INFO', ...context });
  }

  static error(message: string, context?: Omit<LogEntry, 'message'>) {
    this.log({ message, status: 'ERROR', ...context });
  }
}
