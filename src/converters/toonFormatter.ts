/**
 * ToonFormatter - Utility functions for formatting TOON output
 * Designed for n8n node integration
 */

import { ToonConverter, ToonOptions } from './toonConverter';

/**
 * Format HTML Extractor output to TOON
 * @param data HTML Extractor data (array of objects)
 * @param name Root name for the TOON output
 * @param options Formatting options
 */
export function formatHtmlExtractorToToon(
  data: Array<Record<string, any>>, 
  name: string = 'data',
  options: ToonOptions = {}
): string {
  const converter = new ToonConverter(options);
  
  // Handle irregular arrays (objects with different keys)
  if (Array.isArray(data) && data.length > 0) {
    return converter.convertArrayToToon(data, name);
  }
  
  // Handle single object
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    return converter.convertObjectToToon(data, name);
  }
  
  // Fallback
  return `${name}{}: `;
}

/**
 * Format multiple datasets to TOON
 * Useful for processing multiple HTML extractor results
 */
export function formatMultipleToToon(
  datasets: Record<string, Array<Record<string, any>>>,
  options: ToonOptions = {}
): string {
  const converter = new ToonConverter(options);
  const results: string[] = [];
  
  for (const [name, data] of Object.entries(datasets)) {
    if (Array.isArray(data)) {
      results.push(converter.convertArrayToToon(data, name));
    } else if (data && typeof data === 'object') {
      results.push(converter.convertObjectToToon(data, name));
    }
  }
  
  return results.join('\n');
}

/**
 * Parse TOON string back to JavaScript objects
 * Basic parser for TOON format
 */
export function parseToon(toonString: string): Record<string, any> {
  const result: Record<string, any> = {};
  const lines = toonString.split('\n').filter(line => line.trim());
  
  for (const line of lines) {
    const match = line.match(/^([a-zA-Z_][a-zA-Z0-9_]*)(?:\[(\d+)\])?\{([^}]*)\}: (.*)$/);
    if (!match) continue;
    
    const [, name, countStr, fieldsStr, valuesStr] = match;
    const fields = fieldsStr.split(',').map(f => f.trim());
    
    if (countStr) {
      // Array
      const count = parseInt(countStr, 10);
      const valueGroups = valuesStr.split(';').map(g => g.trim());
      
      const arrayData: Array<Record<string, any>> = [];
      for (let i = 0; i < Math.min(count, valueGroups.length); i++) {
        const values = valueGroups[i].split(',').map(v => v.trim());
        const obj: Record<string, any> = {};
        
        for (let j = 0; j < Math.min(fields.length, values.length); j++) {
          obj[fields[j]] = _parseValue(values[j]);
        }
        
        arrayData.push(obj);
      }
      
      result[name] = arrayData;
    } else {
      // Object
      const values = valuesStr.split(',').map(v => v.trim());
      const obj: Record<string, any> = {};
      
      for (let i = 0; i < Math.min(fields.length, values.length); i++) {
        obj[fields[i]] = _parseValue(values[i]);
      }
      
      result[name] = obj;
    }
  }
  
  return result;
}

/**
 * Parse a single TOON value
 */
function _parseValue(str: string): any {
  if (str === '∅' || str === 'null' || str === 'undefined') {
    return null;
  }
  
  // Check if it's a quoted string
  if (str.startsWith('"') && str.endsWith('"')) {
    const inner = str.slice(1, -1);
    // Unescape special characters
    return inner
      .replace(/\\,/g, ',')
      .replace(/\\;/g, ';')
      .replace(/\\"/g, '"')
      .replace(/\\'/g, "'")
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, '\t')
      .replace(/\\\\/g, '\\');
  }
  
  // Check if it's a number
  if (/^-?\d+(\.\d+)?$/.test(str)) {
    return parseFloat(str);
  }
  
  // Check if it's a boolean
  if (str === 'true') return true;
  if (str === 'false') return false;
  
  // Check if it's an array
  if (str.startsWith('[') && str.endsWith(']')) {
    const inner = str.slice(1, -1);
    if (!inner.trim()) return [];
    return inner.split(',').map(v => _parseValue(v.trim()));
  }
  
  // Default to string
  return str;
}

/**
 * ToonFormatter class for more advanced operations
 */
export class ToonFormatter {
  private converter: ToonConverter;
  
  constructor(options: ToonOptions = {}) {
    this.converter = new ToonConverter(options);
  }
  
  /**
   * Format data from n8n HTML Extractor node
   */
  formatFromHtmlExtractor(data: any, rootName: string = 'extracted'): string {
    if (Array.isArray(data)) {
      // Handle irregular arrays
      const normalized = this._normalizeIrregularArray(data);
      return this.converter.convertArrayToToon(normalized, rootName);
    }
    
    if (data && typeof data === 'object') {
      return this.converter.convertObjectToToon(data, rootName);
    }
    
    return `${rootName}{}: `;
  }
  
  /**
   * Normalize irregular arrays (objects with different keys)
   * Fills missing keys with null values
   */
  private _normalizeIrregularArray(data: Array<Record<string, any>>): Array<Record<string, any>> {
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
    
    // Create normalized array
    return data.map(item => {
      const normalized: Record<string, any> = {};
      allKeys.forEach(key => {
        normalized[key] = item && item.hasOwnProperty(key) ? item[key] : null;
      });
      return normalized;
    });
  }
  
  /**
   * Get statistics about the data
   */
  getStats(data: any): Record<string, any> {
    if (Array.isArray(data)) {
      return {
        type: 'array',
        count: data.length,
        keys: this._getAllKeys(data),
        hasNested: data.some(item => 
          item && typeof item === 'object' && 
          Object.values(item).some(val => 
            val && typeof val === 'object' && !Array.isArray(val)
          )
        )
      };
    }
    
    if (data && typeof data === 'object') {
      return {
        type: 'object',
        keys: Object.keys(data),
        hasNested: Object.values(data).some(val => 
          val && typeof val === 'object' && !Array.isArray(val)
        )
      };
    }
    
    return { type: 'primitive', value: data };
  }
  
  private _getAllKeys(data: Array<Record<string, any>>): string[] {
    const keySet = new Set<string>();
    
    data.forEach(item => {
      if (item && typeof item === 'object') {
        Object.keys(item).forEach(key => keySet.add(key));
      }
    });
    
    return Array.from(keySet).sort();
  }
}