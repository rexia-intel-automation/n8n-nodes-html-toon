/**
 * Performance Optimizer for HTML to TOON Converter
 * 
 * Provides optimization strategies for large HTML processing:
 * - Caching
 * - Streaming
 * - Memory management
 * - Performance monitoring
 */

import { ErrorLogger, ErrorSeverity, ConverterError } from './errorHandlers';

export interface PerformanceMetrics {
  startTime: number;
  endTime?: number;
  memoryUsage?: NodeJS.MemoryUsage;
  inputSize: number;
  outputSize?: number;
  operations: string[];
}

export interface CacheEntry<T> {
  data: T;
  timestamp: number;
  size: number;
  hits: number;
}

export interface StreamProcessorOptions {
  chunkSize?: number;
  maxMemoryUsage?: number;
  timeoutMs?: number;
  onProgress?: (progress: { processed: number; total: number; chunk: number }) => void;
}

/**
 * LRU Cache for HTML parsing and conversion results
 */
export class LruCache<K, V> {
  private maxSize: number;
  private cache: Map<K, CacheEntry<V>>;
  private order: K[];

  constructor(maxSize: number = 100) {
    this.maxSize = maxSize;
    this.cache = new Map();
    this.order = [];
  }

  get(key: K): V | null {
    const entry = this.cache.get(key);
    if (!entry) {
      return null;
    }

    // Update access order
    this.order = this.order.filter(k => k !== key);
    this.order.push(key);
    
    entry.hits++;
    return entry.data;
  }

  set(key: K, value: V, size: number = 1): void {
    // Remove if already exists
    if (this.cache.has(key)) {
      this.delete(key);
    }

    // Evict oldest if cache is full
    if (this.order.length >= this.maxSize) {
      const oldestKey = this.order.shift();
      if (oldestKey) {
        this.cache.delete(oldestKey);
      }
    }

    const entry: CacheEntry<V> = {
      data: value,
      timestamp: Date.now(),
      size,
      hits: 1
    };

    this.cache.set(key, entry);
    this.order.push(key);
  }

  delete(key: K): boolean {
    const existed = this.cache.delete(key);
    if (existed) {
      this.order = this.order.filter(k => k !== key);
    }
    return existed;
  }

  clear(): void {
    this.cache.clear();
    this.order = [];
  }

  getStats() {
    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      totalHits: Array.from(this.cache.values()).reduce((sum, entry) => sum + entry.hits, 0),
      memoryUsage: process.memoryUsage()
    };
  }
}

/**
 * HTML Parser Cache
 */
export class HtmlParserCache {
  private static instance: HtmlParserCache;
  private parsedHtmlCache: LruCache<string, any>;
  private tableDataCache: LruCache<string, any[]>;
  private maxHtmlSize: number;

  private constructor() {
    // Cache for parsed HTML DOM (smaller cache since DOM objects are larger)
    this.parsedHtmlCache = new LruCache<string, any>(50);
    
    // Cache for extracted table data (larger cache since arrays are smaller)
    this.tableDataCache = new LruCache<string, any[]>(200);
    
    // Don't cache HTML larger than 500KB
    this.maxHtmlSize = 500 * 1024;
  }

  static getInstance(): HtmlParserCache {
    if (!HtmlParserCache.instance) {
      HtmlParserCache.instance = new HtmlParserCache();
    }
    return HtmlParserCache.instance;
  }

  /**
   * Get parsed HTML from cache or parse and cache it
   */
  async getParsedHtml(html: string, parserFn: (html: string) => Promise<any>): Promise<any> {
    // Don't cache very large HTML
    if (html.length > this.maxHtmlSize) {
      return await parserFn(html);
    }

    const cacheKey = this.generateHtmlKey(html);
    const cached = this.parsedHtmlCache.get(cacheKey);
    
    if (cached) {
      return cached;
    }

    const parsed = await parserFn(html);
    this.parsedHtmlCache.set(cacheKey, parsed, html.length);
    return parsed;
  }

  /**
   * Get table data from cache or extract and cache it
   */
  async getTableData(html: string, extractorFn: (html: string) => Promise<any[]>): Promise<any[]> {
    // Don't cache very large HTML results
    if (html.length > this.maxHtmlSize) {
      return await extractorFn(html);
    }

    const cacheKey = this.generateHtmlKey(html);
    const cached = this.tableDataCache.get(cacheKey);
    
    if (cached) {
      return cached;
    }

    const data = await extractorFn(html);
    this.tableDataCache.set(cacheKey, data, html.length);
    return data;
  }

  private generateHtmlKey(html: string): string {
    // Use a hash of the HTML content as cache key
    // For simplicity, using a basic hash. In production, consider using a proper hash function.
    let hash = 0;
    const maxLength = 1000; // Only hash first 1000 chars for performance
    
    for (let i = 0; i < Math.min(html.length, maxLength); i++) {
      hash = ((hash << 5) - hash) + html.charCodeAt(i);
      hash |= 0; // Convert to 32-bit integer
    }
    
    return `${hash.toString(16)}_${html.length}`;
  }

  clear(): void {
    this.parsedHtmlCache.clear();
    this.tableDataCache.clear();
  }

  getStats() {
    return {
      parsedHtmlCache: this.parsedHtmlCache.getStats(),
      tableDataCache: this.tableDataCache.getStats()
    };
  }
}

/**
 * Stream Processor for large HTML files
 */
export class StreamProcessor {
  private options: Required<StreamProcessorOptions>;

  constructor(options: StreamProcessorOptions = {}) {
    this.options = {
      chunkSize: options.chunkSize || 64 * 1024, // 64KB chunks
      maxMemoryUsage: options.maxMemoryUsage || 200 * 1024 * 1024, // 200MB
      timeoutMs: options.timeoutMs || 30000, // 30 seconds
      onProgress: options.onProgress || (() => {})
    };
  }

  /**
   * Process HTML in chunks to avoid memory issues
   */
  async processHtmlInChunks(
    html: string,
    processorFn: (chunk: string, isLast: boolean) => Promise<any>
  ): Promise<any[]> {
    const startTime = Date.now();
    const totalSize = html.length;
    const chunkSize = this.options.chunkSize;
    const results: any[] = [];
    
    let processed = 0;
    let chunkIndex = 0;

    // Check memory usage before starting
    this.checkMemoryUsage();

    while (processed < totalSize) {
      // Check timeout
      if (Date.now() - startTime > this.options.timeoutMs) {
        throw new ConverterError(
          'Stream processing timeout',
          ErrorSeverity.ERROR,
          {
            operation: 'stream_process',
            timestamp: new Date(),
            metadata: {
              processed,
              totalSize,
              elapsedMs: Date.now() - startTime
            }
          }
        );
      }

      const chunkEnd = Math.min(processed + chunkSize, totalSize);
      const chunk = html.substring(processed, chunkEnd);
      const isLast = chunkEnd >= totalSize;

      try {
        const result = await processorFn(chunk, isLast);
        if (result) {
          results.push(result);
        }
      } catch (error: any) {
        throw new ConverterError(
          `Chunk processing failed at position ${processed}`,
          ErrorSeverity.ERROR,
          {
            operation: 'stream_chunk_process',
            timestamp: new Date(),
            metadata: { chunkIndex, position: processed }
          },
          error
        );
      }

      processed = chunkEnd;
      chunkIndex++;

      // Report progress
      this.options.onProgress({
        processed,
        total: totalSize,
        chunk: chunkIndex
      });

      // Check memory usage periodically
      if (chunkIndex % 10 === 0) {
        this.checkMemoryUsage();
        
        // Force garbage collection if available
        if (global.gc) {
          global.gc();
        }
      }
    }

    return results;
  }

  /**
   * Process large array of objects in batches
   */
  async processArrayInBatches<T, R>(
    array: T[],
    batchSize: number,
    processorFn: (batch: T[]) => Promise<R[]>
  ): Promise<R[]> {
    const results: R[] = [];
    const total = array.length;
    
    for (let i = 0; i < total; i += batchSize) {
      const batch = array.slice(i, i + batchSize);
      
      // Check memory usage
      this.checkMemoryUsage();
      
      try {
        const batchResults = await processorFn(batch);
        results.push(...batchResults);
      } catch (error: any) {
        throw new ConverterError(
          `Batch processing failed at index ${i}`,
          ErrorSeverity.ERROR,
          {
            operation: 'batch_process',
            timestamp: new Date(),
            metadata: { batchIndex: Math.floor(i / batchSize), totalBatches: Math.ceil(total / batchSize) }
          },
          error
        );
      }

      // Report progress
      this.options.onProgress?.({
        processed: Math.min(i + batchSize, total),
        total,
        chunk: Math.floor(i / batchSize) + 1
      });
    }

    return results;
  }

  private checkMemoryUsage(): void {
    const memory = process.memoryUsage();
    const usedMB = memory.heapUsed / 1024 / 1024;
    const maxMB = this.options.maxMemoryUsage / 1024 / 1024;

    if (usedMB > maxMB) {
      const logger = ErrorLogger.getInstance();
      logger.log(
        new ConverterError(
          `Memory usage (${usedMB.toFixed(2)}MB) exceeds limit (${maxMB}MB)`,
          ErrorSeverity.WARNING,
          { operation: 'memory_check', timestamp: new Date() }
        )
      );

      // Attempt to free memory
      if (global.gc) {
        global.gc();
      }
    }
  }
}

/**
 * Performance Monitor
 */
export class PerformanceMonitor {
  private metrics: Map<string, PerformanceMetrics>;
  private logger: ErrorLogger;

  constructor() {
    this.metrics = new Map();
    this.logger = ErrorLogger.getInstance();
  }

  startOperation(operationId: string, inputSize: number): void {
    this.metrics.set(operationId, {
      startTime: Date.now(),
      inputSize,
      operations: []
    });
  }

  recordSubOperation(operationId: string, subOperation: string): void {
    const metric = this.metrics.get(operationId);
    if (metric) {
      metric.operations.push(subOperation);
    }
  }

  endOperation(operationId: string, outputSize?: number): PerformanceMetrics {
    const metric = this.metrics.get(operationId);
    if (!metric) {
      throw new Error(`Operation ${operationId} not found`);
    }

    metric.endTime = Date.now();
    metric.memoryUsage = process.memoryUsage();
    metric.outputSize = outputSize;

    // Log performance if operation took too long
    const duration = metric.endTime - metric.startTime;
    if (duration > 5000) { // 5 seconds
      this.logger.log(
        new ConverterError(
          `Operation ${operationId} took ${duration}ms`,
          ErrorSeverity.WARNING,
          {
            operation: 'performance_monitor',
            timestamp: new Date(),
            metadata: {
              duration,
              inputSize: metric.inputSize,
              outputSize: metric.outputSize,
              operations: metric.operations
            }
          }
        )
      );
    }

    return metric;
  }

  getMetrics(operationId: string): PerformanceMetrics | null {
    return this.metrics.get(operationId) || null;
  }

  getAllMetrics(): Record<string, PerformanceMetrics> {
    return Object.fromEntries(this.metrics.entries());
  }

  clear(): void {
    this.metrics.clear();
  }
}

/**
 * Memory Management Utilities
 */
export class MemoryManager {
  /**
   * Estimate memory usage of an object
   */
  static estimateSize(obj: any): number {
    const visited = new WeakSet();
    return this.estimateSizeRecursive(obj, visited);
  }

  private static estimateSizeRecursive(obj: any, visited: WeakSet<any>): number {
    if (obj === null || obj === undefined) {
      return 0;
    }

    // Avoid circular references
    if (typeof obj === 'object' && obj !== null) {
      if (visited.has(obj)) {
        return 0;
      }
      visited.add(obj);
    }

    switch (typeof obj) {
      case 'number':
        return 8; // 64-bit float
      case 'string':
        return obj.length * 2; // UTF-16
      case 'boolean':
        return 4;
      case 'object':
        if (Array.isArray(obj)) {
          return obj.reduce((sum, item) => 
            sum + this.estimateSizeRecursive(item, visited), 0
          ) + (obj.length * 8); // Array overhead
        } else {
          let size = 0;
          for (const key in obj) {
            if (obj.hasOwnProperty(key)) {
              size += key.length * 2; // Key size
              size += this.estimateSizeRecursive(obj[key], visited);
            }
          }
          return size + (Object.keys(obj).length * 8); // Object overhead
        }
      default:
        return 0;
    }
  }

  /**
   * Create a memory-efficient shallow copy
   */
  static shallowCopy<T>(obj: T): T {
    if (Array.isArray(obj)) {
      return [...obj] as T;
    } else if (obj && typeof obj === 'object') {
      return { ...obj } as T;
    }
    return obj;
  }

  /**
   * Trim large strings to reduce memory usage
   */
  static trimLargeString(str: string, maxLength: number = 10000): string {
    if (str.length <= maxLength) {
      return str;
    }
    
    const half = Math.floor(maxLength / 2);
    return str.substring(0, half) + '... [trimmed] ...' + str.substring(str.length - half);
  }
}

/**
 * Optimization Strategies
 */
export class OptimizationStrategies {
  /**
   * Optimize HTML before parsing
   */
  static optimizeHtml(html: string): string {
    let optimized = html;
    
    // Remove comments
    optimized = optimized.replace(/<!--[\s\S]*?-->/g, '');
    
    // Remove unnecessary whitespace between tags
    optimized = optimized.replace(/>\s+</g, '><');
    
    // Remove multiple spaces
    optimized = optimized.replace(/\s+/g, ' ');
    
    // Trim
    optimized = optimized.trim();
    
    return optimized;
  }

  /**
   * Optimize data structure for TOON conversion
   */
  static optimizeDataStructure(data: any[]): any[] {
    if (!Array.isArray(data) || data.length === 0) {
      return [];
    }

    // Remove null/undefined entries
    const filtered = data.filter(item => item != null);
    
    // Normalize object keys
    return filtered.map(item => {
      if (typeof item !== 'object' || item === null) {
        return item;
      }
      
      const optimized: Record<string, any> = {};
      for (const key in item) {
        if (item.hasOwnProperty(key)) {
          const value = item[key];
          
          // Skip undefined values
          if (value === undefined) {
            continue;
          }
          
          // Convert empty strings to null for consistency
          optimized[key] = value === '' ? null : value;
        }
      }
      
      return optimized;
    });
  }

  /**
   * Batch processing optimization
   */
  static createBatchProcessor<T, R>(
    processor: (items: T[]) => Promise<R[]>,
    batchSize: number = 1000
  ): (items: T[]) => Promise<R[]> {
    return async (items: T[]) => {
      const streamProcessor = new StreamProcessor();
      return await streamProcessor.processArrayInBatches(items, batchSize, processor);
    };
  }
}