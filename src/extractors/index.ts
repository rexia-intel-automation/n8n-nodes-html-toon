/**
 * HTML Table/List Extractor for n8n node
 * Main entry point combining table and list extraction
 */

import { extractTabularData as extractTables, TableExtractorOptions } from './htmlTableExtractor';
import { extractListTabularData as extractLists, ListExtractorOptions } from './htmlListExtractor';

export interface ExtractorOptions extends TableExtractorOptions, ListExtractorOptions {
  /**
   * Extract tables
   * @default true
   */
  extractTables?: boolean;
  /**
   * Extract lists
   * @default true
   */
  extractLists?: boolean;
  /**
   * Merge tables and lists into single array
   * @default true
   */
  mergeResults?: boolean;
}

/**
 * Extract tabular data from HTML (tables and lists)
 * @param html HTML string
 * @param options Extraction options
 * @returns Array of objects
 */
export function extractTabularData(html: string, options: ExtractorOptions = {}): Record<string, any>[] {
  const {
    extractTables = true,
    extractLists = true,
    mergeResults = true,
    ...extractionOptions
  } = options;

  const results: Record<string, any>[] = [];

  if (extractTables) {
    const tableData = extractTables(html, extractionOptions);
    results.push(...tableData);
  }

  if (extractLists) {
    const listData = extractLists(html, extractionOptions);
    results.push(...listData);
  }

  if (!mergeResults && (extractTables && extractLists)) {
    // Return separate arrays for tables and lists?
    // For now, merge anyway but could add structure
    console.warn('mergeResults=false not fully implemented, returning merged array');
  }

  return results;
}

// Re-export types and individual extractors
export * from './htmlTableExtractor';
export * from './htmlListExtractor';