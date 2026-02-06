/**
 * HTML List Extractor for n8n node
 * Extracts structured data from HTML lists (<ul>, <ol>) with data-* attributes
 */

import * as cheerio from 'cheerio';

export interface ListExtractorOptions {
  /**
   * Include HTML attributes in the output
   * @default false
   */
  includeAttributes?: boolean;
  /**
   * Maximum depth for nested lists
   * @default 5
   */
  maxDepth?: number;
  /**
   * Remove empty list items
   * @default true
   */
  removeEmpty?: boolean;
  /**
   * Key for nested lists in output
   * @default 'children'
   */
  nestedKey?: string;
  /**
   * Prefix for data-* attribute keys
   * @default ''
   */
  dataAttributePrefix?: string;
}

export interface ExtractedListItem {
  text: string;
  dataAttributes: Record<string, string>;
  htmlAttributes: Record<string, string>;
  children?: ExtractedListItem[];
}

export interface ExtractedList {
  type: 'ul' | 'ol';
  items: ExtractedListItem[];
  metadata?: {
    itemCount: number;
    depth: number;
    maxDepth: number;
  };
}

/**
 * Extract list data from HTML string
 * @param html HTML string
 * @param options Extraction options
 * @returns Array of extracted lists
 */
export function extractListData(html: string, options: ListExtractorOptions = {}): ExtractedList[] {
  const {
    includeAttributes = false,
    maxDepth = 5,
    removeEmpty = true,
    nestedKey = 'children',
    dataAttributePrefix = ''
  } = options;

  const $ = cheerio.load(html);
  const lists: ExtractedList[] = [];

  // Find all top-level lists
  $('ul, ol').each((listIndex, listElem) => {
    // Skip nested lists if already processed
    if ($(listElem).parents('ul, ol').length > 0) {
      return;
    }

    const listType = listElem.tagName.toLowerCase() as 'ul' | 'ol';
    const extracted = extractSingleList($, listElem, {
      includeAttributes,
      removeEmpty,
      nestedKey,
      dataAttributePrefix,
      maxDepth,
      currentDepth: 0
    });

    lists.push({
      type: listType,
      items: extracted,
      metadata: {
        itemCount: countListItems(extracted),
        depth: getMaxDepth(extracted),
        maxDepth
      }
    });
  });

  return lists;
}

/**
 * Extract a single list and handle nested lists recursively
 */
function extractSingleList(
  $: cheerio.CheerioAPI,
  listElem: any,
  options: {
    includeAttributes: boolean;
    removeEmpty: boolean;
    nestedKey: string;
    dataAttributePrefix: string;
    maxDepth: number;
    currentDepth: number;
  }
): ExtractedListItem[] {
  const {
    includeAttributes,
    removeEmpty,
    nestedKey,
    dataAttributePrefix,
    maxDepth,
    currentDepth
  } = options;

  if (currentDepth > maxDepth) {
    return [];
  }

  const $list = $(listElem);
  const items: ExtractedListItem[] = [];

  $list.children('li').each((liIndex, liElem) => {
    const $li = $(liElem);
    const text = $li.clone().children().remove().end().text().trim();
    
    // Skip empty items if removeEmpty is true
    if (removeEmpty && text === '') {
      return;
    }

    // Extract data-* attributes
    const dataAttributes: Record<string, string> = {};
    const htmlAttributes: Record<string, string> = {};
    
    $li.each((_, el) => {
      Object.keys(el.attribs).forEach(attr => {
        if (attr.startsWith('data-')) {
          const key = attr.substring(5); // Remove 'data-' prefix
          const prefixedKey = dataAttributePrefix ? `${dataAttributePrefix}${key}` : key;
          dataAttributes[prefixedKey] = el.attribs[attr];
        } else if (includeAttributes) {
          htmlAttributes[attr] = el.attribs[attr];
        }
      });
    });

    // Check for nested lists
    const nestedLists = $li.children('ul, ol').toArray();
    let children: ExtractedListItem[] | undefined;
    
    if (nestedLists.length > 0 && currentDepth < maxDepth) {
      children = nestedLists.map(nestedList => {
        return extractSingleList($, nestedList, {
          includeAttributes,
          removeEmpty,
          nestedKey,
          dataAttributePrefix,
          maxDepth,
          currentDepth: currentDepth + 1
        });
      }).flat();
    }

    const item: ExtractedListItem = {
      text,
      dataAttributes,
      htmlAttributes: includeAttributes ? htmlAttributes : {}
    };

    if (children && children.length > 0) {
      item.children = children;
    }

    items.push(item);
  });

  return items;
}

/**
 * Convert extracted lists to array of objects
 * @param lists Extracted list data
 * @param options Options for conversion
 * @returns Array of objects
 */
export function listsToObjects(
  lists: ExtractedList[],
  options: {
    flatten?: boolean;
    includeChildren?: boolean;
    childrenKey?: string;
  } = {}
): Record<string, any>[] {
  const {
    flatten = true,
    includeChildren = true,
    childrenKey = 'children'
  } = options;

  const objects: Record<string, any>[] = [];

  lists.forEach(list => {
    list.items.forEach(item => {
      const obj: Record<string, any> = {
        text: item.text,
        ...item.dataAttributes
      };

      if (Object.keys(item.htmlAttributes).length > 0) {
        obj._attributes = item.htmlAttributes;
      }

      if (includeChildren && item.children && item.children.length > 0) {
        if (flatten) {
          // Flatten children into parent object with prefix
          item.children.forEach((child, idx) => {
            obj[`${childrenKey}_${idx}`] = {
              text: child.text,
              ...child.dataAttributes
            };
          });
        } else {
          // Keep nested structure
          obj[childrenKey] = listsToObjects([{
            type: list.type,
            items: item.children,
            metadata: list.metadata
          }], { flatten: false, includeChildren, childrenKey });
        }
      }

      objects.push(obj);
    });
  });

  return objects;
}

/**
 * Count total items in a list structure
 */
function countListItems(items: ExtractedListItem[]): number {
  let count = items.length;
  items.forEach(item => {
    if (item.children) {
      count += countListItems(item.children);
    }
  });
  return count;
}

/**
 * Get maximum depth of nested lists
 */
function getMaxDepth(items: ExtractedListItem[]): number {
  let maxDepth = 0;
  items.forEach(item => {
    if (item.children && item.children.length > 0) {
      const childDepth = getMaxDepth(item.children) + 1;
      if (childDepth > maxDepth) {
        maxDepth = childDepth;
      }
    }
  });
  return maxDepth;
}

/**
 * Main function to extract tabular data from HTML lists
 * @param html HTML string
 * @param options Extraction options
 * @returns Array of objects
 */
export function extractListTabularData(html: string, options: ListExtractorOptions = {}): Record<string, any>[] {
  const lists = extractListData(html, options);
  return listsToObjects(lists, { flatten: true });
}