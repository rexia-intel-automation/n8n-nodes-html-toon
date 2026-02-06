import {
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';

import * as cheerio from 'cheerio';
import axios from 'axios';

import { extractTabularData } from '../../src/extractors/htmlTableExtractor';
import { extractListData } from '../../src/extractors/htmlListExtractor';
import { ToonConverter } from '../../src/converters/toonConverter';
import { formatHtmlExtractorToToon, parseToon } from '../../src/converters/toonFormatter';
import { 
  handleNodeError, 
  createErrorResponse, 
  createPerformanceTimer, 
  optimizeMemoryUsage 
} from '../../src/utils/errorWrappers';

export class HtmlToonNode implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'HTML to TOON',
		name: 'htmlToonNode',
		icon: 'file:htmlToon.svg',
		group: ['transform'],
		version: 1,
		description: 'Convert HTML tables and lists to TOON format',
		defaults: {
			name: 'HTML to TOON',
		},
		inputs: ['main'],
		outputs: ['main'],
		properties: [
			{
				displayName: 'Source Type',
				name: 'sourceType',
				type: 'options',
				options: [
					{
						name: 'URL',
						value: 'url',
						description: 'Fetch HTML from a URL',
					},
					{
						name: 'HTML String',
						value: 'html',
						description: 'Provide HTML directly',
					},
					{
						name: 'Previous Node Data',
						value: 'input',
						description: 'Use HTML from previous node',
					},
				],
				default: 'html',
				description: 'Where to get the HTML from',
			},
			{
				displayName: 'URL',
				name: 'url',
				type: 'string',
				default: '',
				description: 'URL to fetch HTML from',
				displayOptions: {
					show: {
						sourceType: ['url'],
					},
				},
			},
			{
				displayName: 'HTML',
				name: 'html',
				type: 'string',
				typeOptions: {
					rows: 4,
				},
				default: '',
				description: 'HTML string to process',
				displayOptions: {
					show: {
						sourceType: ['html'],
					},
				},
			},
			{
				displayName: 'Extraction Type',
				name: 'extractionType',
				type: 'options',
				options: [
					{
						name: 'Tables Only',
						value: 'tables',
						description: 'Extract only table data',
					},
					{
						name: 'Lists Only',
						value: 'lists',
						description: 'Extract only list data',
					},
					{
						name: 'Tables and Lists',
						value: 'both',
						description: 'Extract both tables and lists',
					},
				],
				default: 'tables',
				description: 'What type of HTML elements to extract',
			},
			{
				displayName: 'Output Format',
				name: 'outputFormat',
				type: 'options',
				options: [
					{
						name: 'TOON String',
						value: 'toon',
						description: 'Output as TOON format string',
					},
					{
						name: 'JSON Object',
						value: 'json',
						description: 'Output as JSON object',
					},
					{
						name: 'Both',
						value: 'both',
						description: 'Output both TOON string and JSON object',
					},
				],
				default: 'toon',
				description: 'Format of the output data',
			},
			{
				displayName: 'Output Name',
				name: 'outputName',
				type: 'string',
				default: 'data',
				description: 'Name to use for the TOON output (e.g., "users", "products")',
			},
			{
				displayName: 'TOON Options',
				name: 'toonOptions',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				options: [
					{
						displayName: 'Null Symbol',
						name: 'nullSymbol',
						type: 'string',
						default: '∅',
						description: 'Symbol to use for null/undefined values',
					},
					{
						displayName: 'Indent Size',
						name: 'indentSize',
						type: 'number',
						default: 2,
						description: 'Indentation size for nested structures',
					},
					{
						displayName: 'Include Count',
						name: 'includeCount',
						type: 'boolean',
						default: true,
						description: 'Whether to include count in brackets [N]',
					},
				],
				description: 'Options for TOON formatting',
			},
			{
				displayName: 'Extraction Options',
				name: 'extractionOptions',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				options: [
					{
						displayName: 'Include Attributes',
						name: 'includeAttributes',
						type: 'boolean',
						default: false,
						description: 'Include HTML attributes in output',
					},
					{
						displayName: 'Remove Empty',
						name: 'removeEmpty',
						type: 'boolean',
						default: true,
						description: 'Remove empty rows and columns',
					},
					{
						displayName: 'Max Depth',
						name: 'maxDepth',
						type: 'number',
						default: 3,
						description: 'Maximum depth for nested tables/lists',
					},
					{
						displayName: 'Infer Headers',
						name: 'inferHeadersFromFirstRow',
						type: 'boolean',
						default: true,
						description: 'Use first row as headers if no <th> found',
					},
				],
				description: 'Options for HTML extraction',
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const timer = createPerformanceTimer();
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
			try {
				timer.start('total');

				// Get node parameters
				const sourceType = this.getNodeParameter('sourceType', itemIndex) as string;
				const extractionType = this.getNodeParameter('extractionType', itemIndex) as string;
				const outputFormat = this.getNodeParameter('outputFormat', itemIndex) as string;
				const outputName = this.getNodeParameter('outputName', itemIndex) as string;
				const toonOptions = this.getNodeParameter('toonOptions', itemIndex, {}) as any;
				const extractionOptions = this.getNodeParameter('extractionOptions', itemIndex, {}) as any;

				// Get HTML content based on source type
				let htmlContent = '';
				
				switch (sourceType) {
					case 'url': {
						const url = this.getNodeParameter('url', itemIndex) as string;
						timer.start('fetch');
						try {
							const response = await axios.get(url, {
								timeout: 10000,
								headers: {
									'User-Agent': 'Mozilla/5.0 (compatible; n8n-html-toon/1.0)',
								},
							});
							htmlContent = response.data;
						} catch (error: any) {
							throw new Error(`Failed to fetch URL: ${error.message}`);
						}
						timer.end('fetch');
						break;
					}
					
					case 'html': {
						htmlContent = this.getNodeParameter('html', itemIndex) as string;
						break;
					}
					
					case 'input': {
						htmlContent = items[itemIndex].json.html || items[itemIndex].json.content || '';
						if (!htmlContent) {
							throw new Error('No HTML content found in input data. Make sure the previous node outputs HTML in "html" or "content" field.');
						}
						break;
					}
				}

				if (!htmlContent.trim()) {
					throw new Error('HTML content is empty');
				}

				// Extract data from HTML
				let extractedData: any[] = [];
				timer.start('extraction');

				if (extractionType === 'tables' || extractionType === 'both') {
					const tableData = extractTabularData(htmlContent, extractionOptions);
					extractedData.push(...tableData);
				}

				if (extractionType === 'lists' || extractionType === 'both') {
					const listData = extractListData(htmlContent, extractionOptions);
					extractedData.push(...listData);
				}

				timer.end('extraction');

				// If no data extracted, create empty result
				if (extractedData.length === 0) {
					const emptyResult = {
						toon: `${outputName}[0]{}: `,
						json: [],
						metadata: {
							count: 0,
							type: 'array',
							sourceType,
							extractionType,
							performance: timer.getStats(),
						},
					};

					const returnItem: INodeExecutionData = {
						json: emptyResult,
						pairedItem: { item: itemIndex },
					};

					returnData.push(returnItem);
					continue;
				}

				// Convert to desired output format
				timer.start('conversion');
				const converter = new ToonConverter(toonOptions);
				let toonString = '';
				let jsonResult: any = extractedData;

				if (extractedData.length === 1 && !Array.isArray(extractedData[0])) {
					// Single object
					toonString = converter.convertObjectToToon(extractedData[0], outputName);
					jsonResult = extractedData[0];
				} else {
					// Array of objects
					toonString = converter.convertArrayToToon(extractedData, outputName);
					jsonResult = extractedData;
				}

				timer.end('conversion');

				// Create result based on output format
				const result: any = {
					metadata: {
						count: extractedData.length,
						type: extractedData.length === 1 && !Array.isArray(extractedData[0]) ? 'object' : 'array',
						sourceType,
						extractionType,
						performance: timer.getStats(),
					},
				};

				if (outputFormat === 'toon' || outputFormat === 'both') {
					result.toon = toonString;
				}

				if (outputFormat === 'json' || outputFormat === 'both') {
					result.json = jsonResult;
				}

				// Add parsed TOON if requested
				if (outputFormat === 'both') {
					try {
						result.parsed = parseToon(toonString);
					} catch (error) {
						// Silent fail for parsing, just don't include it
					}
				}

				// Optimize memory usage
				optimizeMemoryUsage(result);

				const returnItem: INodeExecutionData = {
					json: result,
					pairedItem: { item: itemIndex },
				};

				returnData.push(returnItem);
				timer.end('total');

			} catch (error) {
				const errorResponse = handleNodeError(error as Error, itemIndex);
				const returnItem: INodeExecutionData = {
					json: errorResponse,
					pairedItem: { item: itemIndex },
				};
				returnData.push(returnItem);
			}
		}

		return [returnData];
	}
}