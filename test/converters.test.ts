import { ToonConverter } from '../src/converters/toonConverter';
import { formatHtmlExtractorToToon, parseToon, ToonFormatter } from '../src/converters/toonFormatter';

describe('ToonConverter', () => {
  let converter: ToonConverter;

  beforeEach(() => {
    converter = new ToonConverter();
  });

  test('converts simple array to TOON format', () => {
    const data = [
      { id: 1, name: 'Alice', role: 'admin' },
      { id: 2, name: 'Bob', role: 'user' }
    ];

    const result = converter.convertArrayToToon(data, 'users');
    expect(result).toBe('users[2]{id, name, role}: 1, Alice, admin; 2, Bob, user');
  });

  test('converts array with nested objects', () => {
    const data = [
      { id: 1, name: 'Alice', address: { street: 'Main St', city: 'NYC' } },
      { id: 2, name: 'Bob', address: { street: 'Oak Ave', city: 'LA' } }
    ];

    const result = converter.convertArrayToToon(data, 'users');
    expect(result).toBe('users[2]{id, name, address{street, city}}: 1, Alice, Main St, NYC; 2, Bob, Oak Ave, LA');
  });

  test('converts simple object to TOON format', () => {
    const data = { id: 1, name: 'Alice', role: 'admin' };
    const result = converter.convertObjectToToon(data, 'user');
    expect(result).toBe('user{id, name, role}: 1, Alice, admin');
  });

  test('converts object with nested objects', () => {
    const data = {
      id: 1,
      name: 'Alice',
      address: { street: 'Main St', city: 'NYC' },
      contact: { email: 'alice@example.com', phone: '123-456-7890' }
    };

    const result = converter.convertObjectToToon(data, 'user');
    expect(result).toBe('user{id, name, address{street, city}, contact{email, phone}}: 1, Alice, Main St, NYC, alice@example.com, 123-456-7890');
  });

  test('handles null and undefined values', () => {
    const data = [
      { id: 1, name: 'Alice', role: null },
      { id: 2, name: null, role: 'user' }
    ];

    const result = converter.convertArrayToToon(data, 'users');
    expect(result).toBe('users[2]{id, name, role}: 1, Alice, ∅; 2, ∅, user');
  });

  test('escapes special characters in strings', () => {
    const data = [
      { id: 1, name: 'Alice, Jr.', role: 'admin;super' },
      { id: 2, name: 'Bob "The Boss"', role: 'user\nmanager' }
    ];

    const result = converter.convertArrayToToon(data, 'users');
    expect(result).toBe('users[2]{id, name, role}: 1, "Alice\\, Jr.", "admin\\;super"; 2, "Bob \\"The Boss\\"", "user\\nmanager"');
  });

  test('handles irregular arrays (objects with different keys)', () => {
    const data = [
      { id: 1, name: 'Alice', role: 'admin' },
      { id: 2, name: 'Bob', department: 'Engineering' },
      { id: 3, role: 'user', salary: 50000 }
    ];

    const result = converter.convertArrayToToon(data, 'employees');
    expect(result).toBe('employees[3]{department, id, name, role, salary}: ∅, 1, Alice, admin, ∅; Engineering, 2, Bob, ∅, ∅; ∅, 3, ∅, user, 50000');
  });

  test('supports custom null symbol', () => {
    const customConverter = new ToonConverter({ nullSymbol: 'NULL' });
    const data = [
      { id: 1, name: 'Alice', role: null },
      { id: 2, name: null, role: 'user' }
    ];

    const result = customConverter.convertArrayToToon(data, 'users');
    expect(result).toBe('users[2]{id, name, role}: 1, Alice, NULL; 2, NULL, user');
  });

  test('can disable count in brackets', () => {
    const customConverter = new ToonConverter({ includeCount: false });
    const data = [
      { id: 1, name: 'Alice', role: 'admin' },
      { id: 2, name: 'Bob', role: 'user' }
    ];

    const result = customConverter.convertArrayToToon(data, 'users');
    expect(result).toBe('users{id, name, role}: 1, Alice, admin; 2, Bob, user');
  });

  test('handles empty array', () => {
    const data: any[] = [];
    const result = converter.convertArrayToToon(data, 'users');
    expect(result).toBe('users[0]{}: ');
  });

  test('handles empty object', () => {
    const data = {};
    const result = converter.convertObjectToToon(data, 'user');
    expect(result).toBe('user{}: ');
  });

  test('handles complex nested structures', () => {
    const data = [
      {
        id: 1,
        name: 'Alice',
        profile: {
          age: 30,
          preferences: { theme: 'dark', notifications: true }
        }
      },
      {
        id: 2,
        name: 'Bob',
        profile: {
          age: 25,
          preferences: { theme: 'light', notifications: false }
        }
      }
    ];

    const result = converter.convertArrayToToon(data, 'users');
    expect(result).toBe('users[2]{id, name, profile{age, preferences{notifications, theme}}}: 1, Alice, 30, true, dark; 2, Bob, 25, false, light');
  });
});

describe('formatHtmlExtractorToToon', () => {
  test('formats HTML extractor data', () => {
    const data = [
      { title: 'Product 1', price: '$10', description: 'Great product' },
      { title: 'Product 2', price: '$20', description: 'Excellent product' }
    ];

    const result = formatHtmlExtractorToToon(data, 'products');
    expect(result).toBe('products[2]{description, price, title}: "Great product", "$10", "Product 1"; "Excellent product", "$20", "Product 2"');
  });

  test('handles single object from HTML extractor', () => {
    const data = { title: 'Product 1', price: '$10', description: 'Great product' };
    const result = formatHtmlExtractorToToon(data, 'product');
    expect(result).toBe('product{description, price, title}: "Great product", "$10", "Product 1"');
  });

  test('handles irregular arrays from HTML extractor', () => {
    const data = [
      { title: 'Product 1', price: '$10' },
      { title: 'Product 2', description: 'No price' },
      { price: '$30', stock: 100 }
    ];

    const result = formatHtmlExtractorToToon(data, 'items');
    expect(result).toBe('items[3]{description, price, stock, title}: ∅, "$10", ∅, "Product 1"; "No price", ∅, ∅, "Product 2"; ∅, "$30", 100, ∅');
  });
});

describe('parseToon', () => {
  test('parses simple TOON string', () => {
    const toonString = 'users[2]{id, name, role}: 1, Alice, admin; 2, Bob, user';
    const result = parseToon(toonString);
    
    expect(result.users).toEqual([
      { id: 1, name: 'Alice', role: 'admin' },
      { id: 2, name: 'Bob', role: 'user' }
    ]);
  });

  test('parses TOON with escaped characters', () => {
    const toonString = 'users[1]{id, name}: 1, "Alice\\, Jr."';
    const result = parseToon(toonString);
    
    expect(result.users).toEqual([
      { id: 1, name: 'Alice, Jr.' }
    ]);
  });

  test('parses TOON with nested objects', () => {
    const toonString = 'user{id, name, address{street, city}}: 1, Alice, Main St, NYC';
    const result = parseToon(toonString);
    
    expect(result.user).toEqual({
      id: 1,
      name: 'Alice',
      address: { street: 'Main St', city: 'NYC' }
    });
  });

  test('parses multiple TOON lines', () => {
    const toonString = `users[2]{id, name}: 1, Alice; 2, Bob
products[1]{title, price}: "Laptop", "$999"`;
    
    const result = parseToon(toonString);
    
    expect(result.users).toEqual([
      { id: 1, name: 'Alice' },
      { id: 2, name: 'Bob' }
    ]);
    expect(result.products).toEqual([
      { title: 'Laptop', price: '$999' }
    ]);
  });
});

describe('ToonFormatter', () => {
  let formatter: ToonFormatter;

  beforeEach(() => {
    formatter = new ToonFormatter();
  });

  test('formats from HTML extractor with normalization', () => {
    const data = [
      { title: 'Product 1', price: '$10' },
      { description: 'Product 2 description', price: '$20' },
      { title: 'Product 3', stock: 100 }
    ];

    const result = formatter.formatFromHtmlExtractor(data, 'products');
    expect(result).toBe('products[3]{description, price, stock, title}: ∅, "$10", ∅, "Product 1"; "Product 2 description", "$20", ∅, ∅; ∅, ∅, 100, "Product 3"');
  });

  test('gets statistics about data', () => {
    const data = [
      { id: 1, name: 'Alice', profile: { age: 30 } },
      { id: 2, name: 'Bob' }
    ];

    const stats = formatter.getStats(data);
    expect(stats).toEqual({
      type: 'array',
      count: 2,
      keys: ['id', 'name', 'profile'],
      hasNested: true
    });
  });

  test('handles edge cases with special characters', () => {
    const data = [
      { 
        text: 'Line 1\nLine 2\tTab', 
        csv: 'value,with,commas',
        quotes: 'Text with "quotes"',
        all: 'Comma, semicolon; quote" newline\n tab\t'
      }
    ];

    const result = formatter.formatFromHtmlExtractor(data, 'test');
    const parsed = parseToon(result);
    
    expect(parsed.test[0].text).toBe('Line 1\nLine 2\tTab');
    expect(parsed.test[0].csv).toBe('value,with,commas');
    expect(parsed.test[0].quotes).toBe('Text with "quotes"');
    expect(parsed.test[0].all).toBe('Comma, semicolon; quote" newline\n tab\t');
  });

  test('handles boolean and number values correctly', () => {
    const data = [
      { active: true, count: 42, ratio: 3.14 },
      { active: false, count: 0, ratio: 0.0 }
    ];

    const result = formatter.formatFromHtmlExtractor(data, 'data');
    const parsed = parseToon(result);
    
    expect(parsed.data[0].active).toBe(true);
    expect(parsed.data[0].count).toBe(42);
    expect(parsed.data[0].ratio).toBe(3.14);
    expect(parsed.data[1].active).toBe(false);
    expect(parsed.data[1].count).toBe(0);
    expect(parsed.data[1].ratio).toBe(0);
  });
});

// Run tests if this file is executed directly
if (require.main === module) {
  console.log('Running ToonConverter tests...');
  
  const tests = [
    () => {
      const converter = new ToonConverter();
      const data = [
        { id: 1, name: 'Alice', role: 'admin' },
        { id: 2, name: 'Bob', role: 'user' }
      ];
      const result = converter.convertArrayToToon(data, 'users');
      console.log('✓ Simple array:', result === 'users[2]{id, name, role}: 1, Alice, admin; 2, Bob, user' ? 'PASS' : 'FAIL');
    },
    
    () => {
      const converter = new ToonConverter();
      const data = [
        { id: 1, name: 'Alice, "CEO"', role: 'admin\nsupervisor' },
        { id: 2, name: 'Bob; Jr.', role: 'user,manager' }
      ];
      const result = converter.convertArrayToToon(data, 'users');
      console.log('✓ Escaped characters:', result.includes('\\,') && result.includes('\\"') && result.includes('\\n') ? 'PASS' : 'FAIL');
    },
    
    () => {
      const converter = new ToonConverter();
      const data = [
        { id: 1, name: 'Alice', address: { street: 'Main St', city: 'NYC' } },
        { id: 2, name: 'Bob', address: { street: 'Oak Ave', city: 'LA' } }
      ];
      const result = converter.convertArrayToToon(data, 'users');
      console.log('✓ Nested objects:', result === 'users[2]{id, name, address{street, city}}: 1, Alice, Main St, NYC; 2, Bob, Oak Ave, LA' ? 'PASS' : 'FAIL');
    },
    
    () => {
      const converter = new ToonConverter({ nullSymbol: 'NULL' });
      const data = [
        { id: 1, name: 'Alice', role: null },
        { id: 2, name: null, role: 'user' }
      ];
      const result = converter.convertArrayToToon(data, 'users');
      console.log('✓ Custom null symbol:', result.includes('NULL') ? 'PASS' : 'FAIL');
    }
  ];
  
  tests.forEach(test => {
    try {
      test();
    } catch (e) {
      console.log('✗ Test failed:', e.message);
    }
  });
  
  console.log('Tests completed.');
}