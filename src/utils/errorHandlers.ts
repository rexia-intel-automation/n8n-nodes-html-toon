/**
 * Error Handlers for HTML to TOON Converter
 * 
 * Provides robust error handling, logging, and validation utilities
 */

export enum ErrorSeverity {
  INFO = 'info',
  WARNING = 'warning',
  ERROR = 'error',
  CRITICAL = 'critical'
}

export interface ErrorContext {
  operation: string;
  input?: any;
  metadata?: Record<string, any>;
  timestamp: Date;
}

export interface ValidationError {
  field: string;
  message: string;
  code: string;
}

export class ConverterError extends Error {
  constructor(
    message: string,
    public readonly severity: ErrorSeverity = ErrorSeverity.ERROR,
    public readonly context?: ErrorContext,
    public readonly innerError?: Error
  ) {
    super(message);
    this.name = 'ConverterError';
    
    // Capture stack trace
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, ConverterError);
    }
  }

  toJSON() {
    return {
      name: this.name,
      message: this.message,
      severity: this.severity,
      context: this.context,
      stack: this.stack,
      innerError: this.innerError
    };
  }
}

/**
 * Error Logger - Handles structured logging of errors
 */
export class ErrorLogger {
  private static instance: ErrorLogger;
  private logBuffer: Array<{
    timestamp: Date;
    error: ConverterError;
    metadata?: Record<string, any>;
  }> = [];
  private maxBufferSize = 100;

  private constructor() {}

  static getInstance(): ErrorLogger {
    if (!ErrorLogger.instance) {
      ErrorLogger.instance = new ErrorLogger();
    }
    return ErrorLogger.instance;
  }

  log(error: ConverterError, metadata?: Record<string, any>): void {
    const logEntry = {
      timestamp: new Date(),
      error,
      metadata
    };

    this.logBuffer.push(logEntry);
    
    // Keep buffer size manageable
    if (this.logBuffer.length > this.maxBufferSize) {
      this.logBuffer.shift();
    }

    // Console output for debugging
    if (error.severity === ErrorSeverity.CRITICAL || error.severity === ErrorSeverity.ERROR) {
      console.error(`[${error.severity.toUpperCase()}] ${error.message}`, {
        context: error.context,
        metadata
      });
    } else if (error.severity === ErrorSeverity.WARNING) {
      console.warn(`[WARNING] ${error.message}`, { context: error.context });
    }
  }

  getRecentErrors(limit: number = 10): Array<typeof this.logBuffer[0]> {
    return this.logBuffer.slice(-limit);
  }

  clearBuffer(): void {
    this.logBuffer = [];
  }
}

/**
 * HTML Validation Utilities
 */
export class HtmlValidator {
  /**
   * Validate HTML string for common issues
   */
  static validateHtml(html: string): ValidationError[] {
    const errors: ValidationError[] = [];

    if (!html || html.trim().length === 0) {
      errors.push({
        field: 'html',
        message: 'HTML input is empty',
        code: 'HTML_EMPTY'
      });
      return errors;
    }

    // Check if HTML is malformed
    if (html.length > 10000) {
      const hasOpeningTag = html.includes('<');
      const hasClosingTag = html.includes('>');
      
      if (!hasOpeningTag || !hasClosingTag) {
        errors.push({
          field: 'html',
          message: 'Input may not be valid HTML (missing tags)',
          code: 'HTML_MALFORMED'
        });
      }
    }

    // Check for unclosed tags (basic check)
    const openingTags = (html.match(/<[^/][^>]*>/g) || []).length;
    const closingTags = (html.match(/<\/[^>]+>/g) || []).length;
    
    if (Math.abs(openingTags - closingTags) > 10) {
      errors.push({
        field: 'html',
        message: 'Possible unclosed HTML tags detected',
        code: 'HTML_UNCLOSED_TAGS'
      });
    }

    return errors;
  }

  /**
   * Sanitize HTML by removing dangerous content
   */
  static sanitizeHtml(html: string): string {
    // Remove script tags and their content
    let sanitized = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
    
    // Remove potentially dangerous event handlers
    sanitized = sanitized.replace(/on\w+\s*=\s*"[^"]*"/gi, '');
    sanitized = sanitized.replace(/on\w+\s*=\s*'[^']*'/gi, '');
    sanitized = sanitized.replace(/on\w+\s*=\s*[^"'\s>]*/gi, '');
    
    // Remove iframe, object, embed tags
    sanitized = sanitized.replace(/<(iframe|object|embed)\b[^>]*>.*?<\/\1>/gi, '');
    
    // Remove dangerous protocols
    sanitized = sanitized.replace(/href\s*=\s*["']?\s*(javascript|vbscript|data):/gi, 'href="#removed"');
    
    return sanitized;
  }
}

/**
 * Data Validation Utilities
 */
export class DataValidator {
  /**
   * Validate TOON conversion data
   */
  static validateData(data: any): ValidationError[] {
    const errors: ValidationError[] = [];

    if (data === null || data === undefined) {
      errors.push({
        field: 'data',
        message: 'Data is null or undefined',
        code: 'DATA_NULL'
      });
      return errors;
    }

    // Check for circular references (basic check)
    try {
      JSON.stringify(data);
    } catch (error: any) {
      errors.push({
        field: 'data',
        message: 'Data contains circular references or unserializable values',
        code: 'DATA_CIRCULAR'
      });
    }

    // Check depth for nested objects
    const maxDepth = this.calculateDepth(data);
    if (maxDepth > 10) {
      errors.push({
        field: 'data',
        message: `Data nesting depth (${maxDepth}) exceeds recommended limit of 10`,
        code: 'DATA_DEPTH_EXCEEDED'
      });
    }

    return errors;
  }

  /**
   * Calculate maximum nesting depth of an object/array
   */
  static calculateDepth(obj: any, currentDepth: number = 0): number {
    if (!obj || typeof obj !== 'object') {
      return currentDepth;
    }

    if (Array.isArray(obj)) {
      if (obj.length === 0) return currentDepth;
      return Math.max(...obj.map(item => this.calculateDepth(item, currentDepth + 1)));
    } else {
      const values = Object.values(obj);
      if (values.length === 0) return currentDepth;
      return Math.max(...values.map(value => this.calculateDepth(value, currentDepth + 1)));
    }
  }

  /**
   * Normalize irregular arrays (objects with different keys)
   */
  static normalizeArray(data: Array<Record<string, any>>): Array<Record<string, any>> {
    if (!Array.isArray(data) || data.length === 0) {
      return [];
    }

    // Get all unique keys
    const allKeys = new Set<string>();
    data.forEach(item => {
      if (item && typeof item === 'object') {
        Object.keys(item).forEach(key => allKeys.add(key));
      }
    });

    const normalizedKeys = Array.from(allKeys);

    // Fill missing keys with null
    return data.map(item => {
      const normalized: Record<string, any> = {};
      normalizedKeys.forEach(key => {
        normalized[key] = key in item ? item[key] : null;
      });
      return normalized;
    });
  }

  /**
   * Handle special characters in field names
   */
  static sanitizeFieldName(name: string): string {
    if (!name || typeof name !== 'string') {
      return 'unnamed_field';
    }

    // Remove control characters
    let sanitized = name.replace(/[\x00-\x1F\x7F]/g, '');
    
    // Replace problematic characters with underscores
    sanitized = sanitized.replace(/[,\[\]{}:;'"\n\r\t]/g, '_');
    
    // Remove leading/trailing spaces
    sanitized = sanitized.trim();
    
    // Ensure it's not empty
    if (sanitized.length === 0) {
      return 'unnamed_field';
    }
    
    // Ensure it starts with letter or underscore
    if (!/^[a-zA-Z_]/.test(sanitized)) {
      sanitized = '_' + sanitized;
    }

    return sanitized;
  }
}

/**
 * Error Recovery Utilities
 */
export class ErrorRecovery {
  /**
   * Attempt to recover from HTML parsing errors
   */
  static recoverFromHtmlError(html: string, error: Error): string {
    if (!html) return '';
    
    let recovered = html;
    
    // Common issues and their recovery strategies
    if (error.message.includes('parse') || error.message.includes('malformed')) {
      // Try to fix common HTML issues
      recovered = recovered.replace(/<([^>]+?)\s*\/?>/g, (match, tag) => {
        // Ensure tags are properly closed if they look like they should be
        if (!match.endsWith('/>') && !match.includes('</')) {
          const tagName = tag.split(' ')[0].split('>')[0];
          if (!['br', 'hr', 'img', 'input', 'meta', 'link'].includes(tagName.toLowerCase())) {
            return `<${tag}></${tagName}>`;
          }
        }
        return match;
      });
    }
    
    // Remove null bytes
    recovered = recovered.replace(/\x00/g, '');
    
    // Fix truncated UTF-8 sequences
    recovered = recovered.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]?/g, (match) => {
      if (match.length === 1) return ''; // Remove incomplete surrogate pair
      return match;
    });
    
    return recovered;
  }

  /**
   * Safe JSON parsing with error recovery
   */
  static safeJsonParse(jsonString: string): any {
    try {
      return JSON.parse(jsonString);
    } catch (error) {
      // Attempt to fix common JSON issues
      let fixed = jsonString;
      
      // Fix trailing commas
      fixed = fixed.replace(/,(\s*[}\]])/g, '$1');
      
      // Fix missing quotes on keys
      fixed = fixed.replace(/([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '$1"$2":');
      
      // Fix single quotes
      fixed = fixed.replace(/'([^']*)'/g, (match, content) => {
        return `"${content.replace(/"/g, '\\"')}"`;
      });
      
      try {
        return JSON.parse(fixed);
      } catch {
        // If still failing, return a safe fallback
        return { _error: 'Failed to parse JSON', _input: jsonString.slice(0, 100) };
      }
    }
  }
}

/**
 * Error Boundary - Wraps functions with error handling
 */
export function withErrorBoundary<T>(
  fn: () => T,
  context: Omit<ErrorContext, 'timestamp'>,
  fallback?: T
): T {
  const logger = ErrorLogger.getInstance();
  
  try {
    const result = fn();
    
    // Validate result if it's an object/array
    if (result && typeof result === 'object') {
      const errors = DataValidator.validateData(result);
      if (errors.length > 0) {
        const error = new ConverterError(
          'Data validation failed',
          ErrorSeverity.WARNING,
          {
            ...context,
            timestamp: new Date(),
            metadata: { validationErrors: errors }
          }
        );
        logger.log(error);
      }
    }
    
    return result;
  } catch (error: any) {
    const converterError = error instanceof ConverterError 
      ? error 
      : new ConverterError(
          `Operation failed: ${error.message}`,
          ErrorSeverity.ERROR,
          { ...context, timestamp: new Date() },
          error
        );
    
    logger.log(converterError, { operation: context.operation });
    
    // Attempt recovery if possible
    if (context.input && typeof context.input === 'string') {
      if (context.operation.includes('html')) {
        const recovered = ErrorRecovery.recoverFromHtmlError(context.input as string, error);
        if (recovered !== context.input) {
          logger.log(
            new ConverterError('Attempted HTML recovery', ErrorSeverity.INFO, {
              operation: `${context.operation}_recovery`,
              timestamp: new Date()
            })
          );
          // You might want to retry with recovered input here
        }
      }
    }
    
    return fallback as T;
  }
}