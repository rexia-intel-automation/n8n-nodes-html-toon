/**
 * ToonConverter - Converts objects and arrays to TOON format
 * 
 * TOON Format:
 * - Arrays: name[N]{fields}: value1, value2, ...; valueN
 * - Objects: name{fields}: value1, value2, ...
 * - Nested objects: name{field.subfield}
 * 
 * Examples:
 * users[2]{id, name, role}: 1, Alice, admin; 2, Bob, user
 * user{id, name, address{street, city}}: 1, John, Main St, New York
 */

export interface ToonOptions {
  indentSize?: number;
  nullSymbol?: string;
  includeCount?: boolean;
}

export class ToonConverter {
  private indentSize: number;
  private nullSymbol: string;
  private includeCount: boolean;

  constructor(options: ToonOptions = {}) {
    this.indentSize = options.indentSize ?? 2;
    this.nullSymbol = options.nullSymbol ?? '∅';
    this.includeCount = options.includeCount ?? true;
  }

  /**
   * Convert an array of objects to TOON format
   */
  convertArrayToToon(data: Array<Record<string, any>>, name: string): string {
    if (!Array.isArray(data) || data.length === 0) {
      return `${name}[0]{}: `;
    }

    // Analyze all objects to find all possible keys
    const allKeys = this._getAllKeys(data);
    const hasNestedObjects = allKeys.some(key => 
      data.some(item => item && typeof item[key] === 'object' && item[key] !== null && !Array.isArray(item[key]))
    );

    if (hasNestedObjects) {
      return this._handleArray(name, data, 0, allKeys);
    } else {
      // Simple flat array
      const flatFields = allKeys.join(', ');
      const items = data.map(item => 
        allKeys.map(key => this._formatValue(item?.[key])).join(', ')
      ).join('; ');
      
      const count = this.includeCount ? `[${data.length}]` : '';
      return `${name}${count}{${flatFields}}: ${items}`;
    }
  }

  /**
   * Convert a single object to TOON format
   */
  convertObjectToToon(obj: Record<string, any>, name: string): string {
    if (!obj || typeof obj !== 'object') {
      return `${name}{}: `;
    }

    const keys = Object.keys(obj);
    const hasNested = keys.some(key => 
      obj[key] && typeof obj[key] === 'object' && !Array.isArray(obj[key])
    );

    if (hasNested) {
      return this._handleObject(name, obj, 0, keys);
    } else {
      const fields = keys.join(', ');
      const values = keys.map(key => this._formatValue(obj[key])).join(', ');
      return `${name}{${fields}}: ${values}`;
    }
  }

  /**
   * Main convert method (compatibility with original API)
   */
  convert(key: string, value: any, level: number = 0): string {
    if (Array.isArray(value)) {
      return this._handleArray(key, value, level);
    } else if (value && typeof value === 'object') {
      return this._handleObject(key, value, level);
    } else {
      return `${this._indent(level)}${key}: ${this._formatValue(value)}`;
    }
  }

  /**
   * Handle array conversion (internal)
   */
  private _handleArray(key: string, data: any[], level: number = 0, allKeys?: string[]): string {
    if (data.length === 0) {
      return `${this._indent(level)}${key}[0]{}: `;
    }

    // If allKeys not provided, calculate them
    if (!allKeys) {
      allKeys = this._getAllKeys(data);
    }

    const hasNestedObjects = allKeys.some(keyName => 
      data.some(item => item && typeof item[keyName] === 'object' && item[keyName] !== null && !Array.isArray(item[keyName]))
    );

    if (hasNestedObjects) {
      // Handle nested objects in array
      const nestedFields = allKeys.map(keyName => {
        const sample = data.find(item => item && item[keyName]);
        if (sample && typeof sample[keyName] === 'object' && !Array.isArray(sample[keyName])) {
          const nestedKeys = Object.keys(sample[keyName]);
          return `${keyName}{${nestedKeys.join(', ')}}`;
        }
        return keyName;
      }).join(', ');

      const items = data.map(item => {
        if (!item) return allKeys!.map(() => this.nullSymbol).join(', ');
        
        return allKeys!.map(keyName => {
          const val = item[keyName];
          if (val && typeof val === 'object' && !Array.isArray(val)) {
            const nestedKeys = Object.keys(val);
            return nestedKeys.map(nestedKey => this._formatValue(val[nestedKey])).join(', ');
          }
          return this._formatValue(val);
        }).join(', ');
      }).join('; ');

      const count = this.includeCount ? `[${data.length}]` : '';
      return `${this._indent(level)}${key}${count}{${nestedFields}}: ${items}`;
    } else {
      // Simple array
      const flatFields = allKeys.join(', ');
      const items = data.map(item => 
        allKeys!.map(keyName => this._formatValue(item?.[keyName])).join(', ')
      ).join('; ');
      
      const count = this.includeCount ? `[${data.length}]` : '';
      return `${this._indent(level)}${key}${count}{${flatFields}}: ${items}`;
    }
  }

  /**
   * Handle object conversion (internal)
   */
  private _handleObject(key: string, obj: Record<string, any>, level: number = 0, keys?: string[]): string {
    if (!obj || Object.keys(obj).length === 0) {
      return `${this._indent(level)}${key}{}: `;
    }

    if (!keys) {
      keys = Object.keys(obj);
    }

    const hasNested = keys.some(keyName => 
      obj[keyName] && typeof obj[keyName] === 'object' && !Array.isArray(obj[keyName])
    );

    if (hasNested) {
      // Handle nested objects
      const nestedFields = keys.map(keyName => {
        const val = obj[keyName];
        if (val && typeof val === 'object' && !Array.isArray(val)) {
          const nestedKeys = Object.keys(val);
          return `${keyName}{${nestedKeys.join(', ')}}`;
        }
        return keyName;
      }).join(', ');

      const values = keys.map(keyName => {
        const val = obj[keyName];
        if (val && typeof val === 'object' && !Array.isArray(val)) {
          const nestedKeys = Object.keys(val);
          return nestedKeys.map(nestedKey => this._formatValue(val[nestedKey])).join(', ');
        }
        return this._formatValue(val);
      }).join(', ');

      return `${this._indent(level)}${key}{${nestedFields}}: ${values}`;
    } else {
      // Simple object
      const fields = keys.join(', ');
      const values = keys.map(keyName => this._formatValue(obj[keyName])).join(', ');
      return `${this._indent(level)}${key}{${fields}}: ${values}`;
    }
  }

  /**
   * Get all unique keys from an array of objects
   */
  private _getAllKeys(data: Array<Record<string, any>>): string[] {
    const keySet = new Set<string>();
    
    data.forEach(item => {
      if (item && typeof item === 'object') {
        Object.keys(item).forEach(key => keySet.add(key));
      }
    });
    
    return Array.from(keySet).sort();
  }

  /**
   * Format a value for TOON output
   */
  private _formatValue(val: any): string {
    if (val === null || val === undefined) {
      return this.nullSymbol;
    }
    
    if (typeof val === 'string') {
      // Escape special characters: commas, semicolons, quotes, newlines
      let escaped = val
        .replace(/\\/g, '\\\\')  // Escape backslashes first
        .replace(/,/g, '\\,')    // Escape commas
        .replace(/;/g, '\\;')    // Escape semicolons
        .replace(/"/g, '\\"')    // Escape double quotes
        .replace(/'/g, "\\'")    // Escape single quotes
        .replace(/\n/g, '\\n')   // Escape newlines
        .replace(/\r/g, '\\r')   // Escape carriage returns
        .replace(/\t/g, '\\t');  // Escape tabs
      
      // If string contains escaped characters or spaces, wrap in quotes
      if (escaped.includes('\\') || escaped.includes(' ') || escaped.includes(',')) {
        return `"${escaped}"`;
      }
      return escaped;
    }
    
    if (typeof val === 'number' || typeof val === 'boolean') {
      return String(val);
    }
    
    if (typeof val === 'object') {
      if (Array.isArray(val)) {
        return `[${val.map(v => this._formatValue(v)).join(', ')}]`;
      }
      // For nested objects, represent as JSON string
      return `"${JSON.stringify(val).replace(/"/g, '\\"')}"`;
    }
    
    return String(val);
  }

  /**
   * Create indentation string
   */
  private _indent(level: number): string {
    return ' '.repeat(level * this.indentSize);
  }
}