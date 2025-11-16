# n8n-nodes-html-toon

This is an n8n community node that converts HTML to TOON (Text Object Oriented Notation) format, with specialized support for extracting links from HTML documents.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/reference/license/) workflow automation platform.

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation.

### Manual Installation

1. Go to **Settings > Community Nodes**
2. Select **Install**
3. Enter `n8n-nodes-html-toon` in **Enter npm package name**
4. Click **Install**

### npm Installation

```bash
npm install n8n-nodes-html-toon
```

## Operations

### Extract Links

Extracts all links from HTML content and converts them to TOON format.

**Features:**
- Extract `<a href>` links
- Optionally include `<img src>` image URLs
- Resolve relative URLs to absolute URLs
- Remove duplicate links
- Support for custom base URL

**Example Output:**
```
lista_links[3]:
  - link: "https://example.com/page1"
  - link: "https://example.com/page2"
  - link: "https://example.com/image.jpg"
```

### Convert Full HTML

Converts the full HTML structure to TOON format, including:
- Document title
- Headings (h1-h6)
- Paragraphs

**Example Output:**
```
html_document:
  title: "Example Page"
  headings[2]:
    - level: "h1"
      text: "Main Title"
    - level: "h2"
      text: "Subtitle"
  paragraphs[1]:
    - "This is a paragraph."
```

## Configuration

### Parameters

#### HTML Source Field
- **Type:** String
- **Default:** `html`
- **Description:** Name of the field containing the HTML content

#### Include Images (Extract Links only)
- **Type:** Boolean
- **Default:** `true`
- **Description:** Whether to include image src URLs in the link extraction

#### Base URL (Extract Links only)
- **Type:** String
- **Default:** Empty
- **Description:** Base URL to resolve relative links (e.g., `https://example.com`)

#### Remove Duplicates (Extract Links only)
- **Type:** Boolean
- **Default:** `true`
- **Description:** Whether to remove duplicate links

#### Output Format
- **Type:** Options
- **Default:** `With Metadata`
- **Options:**
  - `TOON Only`: Output only the TOON formatted string
  - `With Metadata`: Include metadata like link count and HTML length

## Usage Example

### Basic Link Extraction

1. Add an HTTP Request node to fetch HTML
2. Add the HTML to TOON node
3. Configure:
   - **Operation:** Extract Links
   - **HTML Source Field:** `html` (or your field name)
   - **Include Images:** `true`
   - **Base URL:** `https://example.com`

### Sample Workflow

```
HTTP Request → HTML to TOON → Process Links
```

### Input Example

```json
{
  "html": "<html><body><a href='/page1'>Link 1</a><a href='https://external.com'>Link 2</a><img src='image.jpg'></body></html>"
}
```

### Output Example (With Metadata)

```json
{
  "input_index": 0,
  "html_length": 145,
  "links_found": 3,
  "toon": "lista_links[3]:\n  - link: \"https://example.com/page1\"\n  - link: \"https://external.com\"\n  - link: \"https://example.com/image.jpg\"",
  "links": [
    "https://example.com/page1",
    "https://external.com",
    "https://example.com/image.jpg"
  ]
}
```

## What is TOON Format?

TOON (Text Object Oriented Notation) is a human-readable data serialization format designed for representing structured data in a clean, indented format. It's particularly useful for:

- Representing lists and hierarchical data
- Easy human readability
- Simple parsing
- Compact representation

## Development

### Setup

```bash
npm install
```

### Build

```bash
npm run build
```

### Lint

```bash
npm run lint
```

## Compatibility

Tested with n8n version 1.20.0 and above.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/community-nodes/)
- [n8n node development documentation](https://docs.n8n.io/integrations/creating-nodes/)

## License

[MIT](LICENSE)

## Support

For issues, feature requests, or questions, please open an issue on the [GitHub repository](https://github.com/rexia-intel-automation/n8n-nodes-html-toon/issues).
