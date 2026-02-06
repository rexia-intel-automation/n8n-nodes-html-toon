/**
 * HTML Table Extractor for n8n node
 * Extracts tabular data from HTML tables and converts to array of objects
 */

import * as cheerio from 'cheerio';

export interface TableExtractorOptions {
  /**
   * Include HTML attributes in the output
   * @default false
   */
  includeAttributes?: boolean;
  /**
   * Maximum depth for nested tables
   * @default 3
   */
  maxDepth?: number;
  /**
   * Remove empty rows and columns
   * @default true
   */
  removeEmpty?: boolean;
  /**
   * Use first row as headers if no <th> found
   * @default true
   */
  inferHeadersFromFirstRow?: boolean;
  /**
   * Prefix for nested table keys
   * @default 'table_'
   */
  nestedTablePrefix?: string;
}

export interface ExtractedTable {
  data: Record<string, any>[];
  headers: string[];
  metadata?: {
    rowCount: number;
    columnCount: number;
    depth: number;
  };
}

/**
 * Extract tabular data from HTML string
 * @param html HTML string
 * @param options Extraction options
 * @returns Array of objects representing table rows
 */
export function extractTableData(html: string, options: TableExtractorOptions = {}): ExtractedTable[] {
  const {
    includeAttributes = false,
    maxDepth = 3,
    removeEmpty = true,
    inferHeadersFromFirstRow = true,
    nestedTablePrefix = 'table_'
  } = options;

  const $ = cheerio.load(html);
  const tables: ExtractedTable[] = [];

  // Find all top-level tables
  $('table').each((tableIndex, tableElem) => {
    // Skip nested tables if already processed
    if ($(tableElem).parents('table').length > 0) {
      return;
    }

    const extracted = extractSingleTable($, tableElem, {
      includeAttributes,
      removeEmpty,
      inferHeadersFromFirstRow,
      nestedTablePrefix,
      maxDepth,
      currentDepth: 0
    });

    if (extracted.data.length > 0) {
      tables.push(extracted);
    }
  });

  return tables;
}

/**
 * Extract a single table and handle nested tables recursively
 */
function extractSingleTable(
  $: cheerio.CheerioAPI,
  tableElem: any,
  options: {
    includeAttributes: boolean;
    removeEmpty: boolean;
    inferHeadersFromFirstRow: boolean;
    nestedTablePrefix: string;
    maxDepth: number;
    currentDepth: number;
  }
): ExtractedTable {
  const {
    includeAttributes,
    removeEmpty,
    inferHeadersFromFirstRow,
    nestedTablePrefix,
    maxDepth,
    currentDepth
  } = options;

  if (currentDepth > maxDepth) {
    return { data: [], headers: [], metadata: { rowCount: 0, columnCount: 0, depth: currentDepth } };
  }

  const $table = $(tableElem);
  const rows = $table.find('tr').toArray();
  
  // Extract headers from th elements
  let headers: string[] = [];
  const firstRow = rows[0];
  if (firstRow) {
    const $firstRow = $(firstRow);
    const thCells = $firstRow.find('th').toArray();
    
    if (thCells.length > 0) {
      headers = thCells.map((th, idx) => {
        const text = $(th).text().trim();
        if (text) return text;
        return `column_${idx + 1}`;
      });
    } else if (inferHeadersFromFirstRow) {
      // Use first row as headers if no th found
      const tdCells = $firstRow.find('td').toArray();
      headers = tdCells.map((td, idx) => {
        const text = $(td).text().trim();
        if (text) return text;
        return `column_${idx + 1}`;
      });
      // Remove first row from data rows
      rows.shift();
    }
  }

  // If still no headers, generate column names
  if (headers.length === 0) {
    // Determine max columns
    let maxCols = 0;
    rows.forEach(row => {
      const cols = $(row).find('td').length;
      if (cols > maxCols) maxCols = cols;
    });
    headers = Array.from({ length: maxCols }, (_, i) => `column_${i + 1}`);
  }

  const data: Record<string, any>[] = [];
  
  rows.forEach((row, rowIndex) => {
    const $row = $(row);
    const cells = $row.find('td').toArray();
    
    if (cells.length === 0 && removeEmpty) {
      return; // Skip empty rows
    }

    const rowData: Record<string, any> = {};
    
    cells.forEach((cell, colIndex) => {
      const $cell = $(cell);
      const header = headers[colIndex] || `column_${colIndex + 1}`;
      
      // Check for nested tables
      const nestedTables = $cell.find('table').toArray();
      let cellValue: any;
      
      if (nestedTables.length > 0 && currentDepth < maxDepth) {
        // Extract nested tables
        const nestedData = nestedTables.map((nestedTable, nestedIdx) => {
          const extracted = extractSingleTable($, nestedTable, {
            includeAttributes,
            removeEmpty,
            inferHeadersFromFirstRow,
            nestedTablePrefix,
            maxDepth,
            currentDepth: currentDepth + 1
          });
          return extracted.data;
        }).flat();
        
        if (nestedData.length === 1) {
          cellValue = nestedData[0];
        } else if (nestedData.length > 1) {
          cellValue = nestedData;
        } else {
          cellValue = $cell.clone().children().remove().end().text().trim();
        }
      } else {
        cellValue = $cell.text().trim();
      }
      
      // Skip empty cells if removeEmpty is true
      if (removeEmpty && (cellValue === '' || cellValue === null || cellValue === undefined)) {
        return;
      }
      
      // Include attributes if requested
      if (includeAttributes) {
        const attrs: Record<string, string> = {};
        $cell.each((_, el) => {
          Object.keys(el.attribs).forEach(attr => {
            attrs[attr] = el.attribs[attr];
          });
        });
        if (Object.keys(attrs).length > 0) {
          rowData[`${header}_attributes`] = attrs;
        }
      }
      
      rowData[header] = cellValue;
    });
    
    // Skip completely empty rows
    if (removeEmpty && Object.keys(rowData).length === 0) {
      return;
    }
    
    data.push(rowData);
  });

  return {
    data,
    headers,
    metadata: {
      rowCount: data.length,
      columnCount: headers.length,
      depth: currentDepth
    }
  };
}

/**
 * Main function to extract tabular data from HTML (tables and lists)
 * @param html HTML string
 * @param options Extraction options
 * @returns Array of objects
 */
export function extractTabularData(html: string, options: TableExtractorOptions = {}): Record<string, any>[] {
  const tables = extractTableData(html, options);
  
  // Flatten all table data into single array
  const allData: Record<string, any>[] = [];
  tables.forEach(table => {
    allData.push(...table.data);
  });
  
  return allData;
}