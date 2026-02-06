# Example Workflows

This directory contains example workflows that demonstrate how to use the HTML to TOON node in various scenarios.

## 📋 Available Examples

### 1. Basic Workflow (`basic-workflow.json`)
**Use Case**: Simple HTML table extraction and conversion

**Description**: 
- Extracts data from a hardcoded HTML table
- Outputs both TOON string and JSON format
- Uses a manual trigger for testing

**Key Features**:
- Basic table extraction
- Multiple output formats
- Manual execution

### 2. Web Scraping Workflow (`web-scraping-workflow.json`)
**Use Case**: Automated web scraping with database storage

**Description**:
- Fetches HTML from a URL
- Extracts table data
- Saves to PostgreSQL database
- Sends Telegram notification
- Runs on a schedule (daily at 9 AM)

**Key Features**:
- URL fetching
- Database integration
- Notifications
- Scheduled execution

### 3. AI Pipeline Workflow (`ai-pipeline-workflow.json`)
**Use Case**: AI-powered news analysis pipeline

**Description**:
- Fetches news website HTML
- Extracts articles using both tables and lists
- Sends TOON format to OpenAI for analysis
- Saves results to Notion
- Sends Telegram summary
- Sends email alerts for breaking news
- Runs every 2 hours

**Key Features**:
- AI integration (OpenAI)
- Multiple output destinations
- Conditional alerts
- Complex scheduling

## 🚀 How to Use Examples

### Importing Workflows

1. **In n8n**:
   - Go to **Workflows** → **Import from file**
   - Select the JSON file
   - Click **Import**

2. **Via n8n API**:
   ```bash
   curl -X POST 'https://your-n8n.com/api/v1/workflows' \
     -H 'Content-Type: application/json' \
     -H 'Authorization: Bearer YOUR_API_KEY' \
     -d @basic-workflow.json
   ```

### Configuring Examples

Before running the examples, you may need to configure:

1. **Database Connections** (Postgres/Notion):
   - Update connection credentials
   - Adjust table/database names

2. **API Keys** (OpenAI/Telegram):
   - Add your API keys in credentials
   - Update chat IDs/email addresses

3. **URLs**:
   - Replace example URLs with real targets
   - Adjust HTML structure if needed

### Customizing for Your Use Case

Each example is modular - you can:

1. **Swap Input Sources**:
   - Replace HTTP Request with Webhook
   - Use file upload instead of URL

2. **Change Output Destinations**:
   - Use Google Sheets instead of Postgres
   - Send to Slack instead of Telegram

3. **Adjust Processing**:
   - Add data transformation nodes
   - Include data validation
   - Add error handling

## 🔧 Example Configuration Details

### Basic Workflow

```json
{
  "html": "<table>...</table>",
  "sourceType": "html",
  "extractionType": "tables",
  "outputFormat": "both",
  "outputName": "products"
}
```

**Expected Output**:
```json
{
  "toon": "products[3]{name, price, stock}: ...",
  "json": [...],
  "metadata": {...}
}
```

### Web Scraping Workflow

**Extraction Options**:
```json
{
  "removeEmpty": true,
  "inferHeadersFromFirstRow": true,
  "maxDepth": 2
}
```

**TOON Options**:
```json
{
  "nullSymbol": "N/A",
  "includeCount": true
}
```

### AI Pipeline Workflow

**AI Prompt Structure**:
```
Analyze these news articles:
{{ $json.toon }}

Instructions:
1. Identify main topics
2. Categorize articles
3. Highlight breaking news
4. Provide sentiment analysis
```

## 🧪 Testing Examples

### Local Testing

1. **Install n8n**:
   ```bash
   npm install -g n8n
   ```

2. **Run with custom nodes**:
   ```bash
   n8n start --tunnel
   ```

3. **Import workflow** and test with sample data

### Production Testing

1. **Start with small data sets**
2. **Monitor performance metrics**
3. **Check error logs**
4. **Validate output format**

## 📊 Performance Tips

1. **For large HTML**:
   - Use `maxDepth: 2` or lower
   - Enable `removeEmpty: true`
   - Consider pagination

2. **For real-time processing**:
   - Cache frequently accessed URLs
   - Use CDN if available
   - Implement rate limiting

3. **For AI pipelines**:
   - Limit token count in prompts
   - Batch process when possible
   - Use streaming responses

## 🆘 Troubleshooting

### Common Issues

1. **No data extracted**:
   - Check HTML structure
   - Verify table/list selectors
   - Test with simpler HTML

2. **Invalid TOON output**:
   - Check special character handling
   - Verify null symbol configuration
   - Test with sample converter

3. **Performance issues**:
   - Reduce `maxDepth`
   - Enable `removeEmpty`
   - Consider memory optimization

### Debugging Steps

1. **Add Debug Node** after HTML to TOON node
2. **Check metadata** for extraction statistics
3. **Validate HTML** input structure
4. **Test with known-good HTML**

## 🔄 Extending Examples

### Adding New Features

1. **Custom Extraction**:
   - Modify `extractors/` code
   - Add new extraction types
   - Create custom parsers

2. **Additional Outputs**:
   - Add new output formats
   - Create custom serializers
   - Integrate with other systems

3. **Enhanced Error Handling**:
   - Add retry logic
   - Implement fallback sources
   - Create detailed error reporting

### Creating Your Own Examples

1. **Start simple** - basic extraction first
2. **Add complexity** gradually
3. **Test each component** separately
4. **Document configuration** options

## 📚 Additional Resources

- [n8n Documentation](https://docs.n8n.io/)
- [TOON Format Specification](../README.md#toon-format-explained)
- [API Integration Guide](https://docs.n8n.io/integrations/)
- [Community Forum](https://community.n8n.io/)

## 🤝 Contributing Examples

Have a great workflow example? Share it!

1. Fork the repository
2. Add your example to `examples/`
3. Update this README
4. Submit a pull request

---

**Need help?** Open an issue or join the n8n community forum!