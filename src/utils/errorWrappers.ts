/**
 * Error Wrappers for n8n Node Integration
 * 
 * These functions provide the interface expected by HtmlToonNode.ts
 * while using the existing errorHandlers and performanceOptimizer implementations
 */

import { 
  ErrorLogger, 
  ErrorSeverity, 
  ConverterError,
  withErrorBoundary,
  ErrorContext
} from './errorHandlers';

import {
  PerformanceMonitor,
  MemoryManager
} from './performanceOptimizer';

/**
 * Wrapper for handleNodeError function expected by HtmlToonNode.ts
 */
export function handleNodeError(error: Error, index: number): any {
  const logger = ErrorLogger.getInstance();
  
  const converterError = error instanceof ConverterError
    ? error
    : new ConverterError(
        `Node execution error: ${error.message}`,
        ErrorSeverity.ERROR,
        {
          operation: 'n8n_node_execution',
          input: { nodeIndex: index },
          timestamp: new Date()
        },
        error
      );
  
  logger.log(converterError);
  
  return {
    success: false,
    error: {
      message: converterError.message,
      severity: converterError.severity,
      context: converterError.context
    },
    index
  };
}

/**
 * Wrapper for createErrorResponse function expected by HtmlToonNode.ts
 */
export function createErrorResponse(message: string, details?: any): any {
  const error = new ConverterError(
    message,
    ErrorSeverity.ERROR,
    {
      operation: 'n8n_node_response',
      timestamp: new Date(),
      metadata: details
    }
  );
  
  return {
    json: null,
    toon: '',
    stats: {
      error: error.message,
      success: false,
      processingTime: 0
    },
    metadata: {
      error: true,
      details: error.context
    }
  };
}

/**
 * Wrapper for createPerformanceTimer function expected by HtmlToonNode.ts
 */
export function createPerformanceTimer() {
  return {
    start: () => Date.now(),
    end: (startTime: number) => ({
      processingTime: Date.now() - startTime,
      startTime,
      endTime: Date.now()
    })
  };
}

/**
 * Wrapper for optimizeMemoryUsage function expected by HtmlToonNode.ts
 */
export function optimizeMemoryUsage(data: any): any {
  // Simple optimization: remove empty values and truncate large strings
  if (Array.isArray(data)) {
    return data.map(item => optimizeMemoryUsage(item));
  } else if (data && typeof data === 'object') {
    const optimized: any = {};
    for (const [key, value] of Object.entries(data)) {
      if (value !== null && value !== undefined && value !== '') {
        if (typeof value === 'string' && value.length > 1000) {
          optimized[key] = value.substring(0, 1000) + '... [truncated]';
        } else {
          optimized[key] = value;
        }
      }
    }
    return optimized;
  }
  return data;
}

/**
 * Safe execution wrapper for n8n node operations
 */
export function safeExecute<T>(
  operation: string,
  fn: () => T,
  context?: Omit<ErrorContext, 'timestamp'>,
  fallback?: T
): T {
  return withErrorBoundary(
    fn,
    {
      operation,
      ...context,
      timestamp: new Date()
    } as any,
    fallback
  );
}

export default {
  handleNodeError,
  createErrorResponse,
  createPerformanceTimer,
  optimizeMemoryUsage,
  safeExecute
};