import {
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	NodeOperationError,
} from 'n8n-workflow';

import { JSDOM } from 'jsdom';

export class HtmlToToon implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'HTML to TOON',
		name: 'htmlToToon',
		icon: 'file:htmltotoon.svg',
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description: 'Convert HTML to TOON format with link extraction',
		defaults: {
			name: 'HTML to TOON',
		},
		inputs: ['main'],
		outputs: ['main'],
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Extract Links',
						value: 'extractLinks',
						description: 'Extract all links from HTML and convert to TOON format',
						action: 'Extract links from HTML',
					},
					{
						name: 'Convert Full HTML',
						value: 'convertFull',
						description: 'Convert full HTML structure to TOON format',
						action: 'Convert full HTML to TOON',
					},
				],
				default: 'extractLinks',
			},
			{
				displayName: 'HTML Source Field',
				name: 'htmlField',
				type: 'string',
				default: 'html',
				description: 'Name of the field containing the HTML content',
				placeholder: 'html',
			},
			{
				displayName: 'Include Images',
				name: 'includeImages',
				type: 'boolean',
				default: true,
				displayOptions: {
					show: {
						operation: ['extractLinks'],
					},
				},
				description: 'Whether to include image src URLs in the link extraction',
			},
			{
				displayName: 'Base URL',
				name: 'baseUrl',
				type: 'string',
				default: '',
				displayOptions: {
					show: {
						operation: ['extractLinks'],
					},
				},
				description: 'Base URL to resolve relative links (optional)',
				placeholder: 'https://example.com',
			},
			{
				displayName: 'Remove Duplicates',
				name: 'removeDuplicates',
				type: 'boolean',
				default: true,
				displayOptions: {
					show: {
						operation: ['extractLinks'],
					},
				},
				description: 'Whether to remove duplicate links',
			},
			{
				displayName: 'Output Format',
				name: 'outputFormat',
				type: 'options',
				options: [
					{
						name: 'TOON Only',
						value: 'toonOnly',
						description: 'Output only the TOON formatted string',
					},
					{
						name: 'With Metadata',
						value: 'withMetadata',
						description: 'Include metadata like link count and HTML length',
					},
				],
				default: 'withMetadata',
				description: 'Choose the output format',
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];
		const operation = this.getNodeParameter('operation', 0) as string;
		const htmlField = this.getNodeParameter('htmlField', 0) as string;
		const outputFormat = this.getNodeParameter('outputFormat', 0) as string;

		for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
			try {
				const item = items[itemIndex];

				// Get HTML content from specified field
				const html = this.getNodeParameter('htmlField', itemIndex, '') as string;
				const htmlContent = item.json[html] as string;

				if (!htmlContent || typeof htmlContent !== 'string') {
					throw new NodeOperationError(
						this.getNode(),
						`No HTML content found in field '${htmlField}'`,
						{ itemIndex }
					);
				}

				if (operation === 'extractLinks') {
					const includeImages = this.getNodeParameter('includeImages', itemIndex) as boolean;
					const baseUrl = this.getNodeParameter('baseUrl', itemIndex) as string;
					const removeDuplicates = this.getNodeParameter('removeDuplicates', itemIndex) as boolean;

					const result = HtmlToToon.extractLinks(
						htmlContent,
						includeImages,
						baseUrl,
						removeDuplicates
					);

					if (outputFormat === 'toonOnly') {
						returnData.push({
							json: {
								toon: result.toon,
							},
							pairedItem: itemIndex,
						});
					} else {
						returnData.push({
							json: {
								input_index: itemIndex,
								html_length: htmlContent.length,
								links_found: result.links.length,
								toon: result.toon,
								links: result.links,
							},
							pairedItem: itemIndex,
						});
					}
				} else if (operation === 'convertFull') {
					const result = HtmlToToon.convertFullHtml(htmlContent);

					if (outputFormat === 'toonOnly') {
						returnData.push({
							json: {
								toon: result.toon,
							},
							pairedItem: itemIndex,
						});
					} else {
						returnData.push({
							json: {
								input_index: itemIndex,
								html_length: htmlContent.length,
								toon: result.toon,
							},
							pairedItem: itemIndex,
						});
					}
				}
			} catch (error) {
				if (this.continueOnFail()) {
					const errorMessage = error instanceof Error ? error.message : String(error);
					returnData.push({
						json: {
							error: errorMessage,
						},
						pairedItem: itemIndex,
					});
					continue;
				}
				throw error;
			}
		}

		return [returnData];
	}

	private static extractLinks(
		html: string,
		includeImages: boolean,
		baseUrl: string,
		removeDuplicates: boolean
	): { links: string[]; toon: string } {
		const dom = new JSDOM(html);
		const doc = dom.window.document;
		const linksSet = new Set<string>();
		const linksArray: string[] = [];

		// Extract anchor links
		const anchorElements = doc.querySelectorAll('a[href]');
		anchorElements.forEach((el: Element) => {
			let href = el.getAttribute('href')?.trim();
			if (href) {
				try {
					// Resolve relative URLs
					if (baseUrl) {
						href = new URL(href, baseUrl).href;
					} else if (doc.URL && doc.URL !== 'about:blank') {
						href = new URL(href, doc.URL).href;
					}
				} catch (e) {
					// If URL resolution fails, keep as is
				}

				if (removeDuplicates) {
					linksSet.add(href);
				} else {
					linksArray.push(href);
				}
			}
		});

		// Extract image links if enabled
		if (includeImages) {
			const imageElements = doc.querySelectorAll('img[src]');
			imageElements.forEach((el: Element) => {
				let src = el.getAttribute('src')?.trim();
				if (src) {
					try {
						// Resolve relative URLs
						if (baseUrl) {
							src = new URL(src, baseUrl).href;
						} else if (doc.URL && doc.URL !== 'about:blank') {
							src = new URL(src, doc.URL).href;
						}
					} catch (e) {
						// If URL resolution fails, keep as is
					}

					if (removeDuplicates) {
						linksSet.add(src);
					} else {
						linksArray.push(src);
					}
				}
			});
		}

		const links = removeDuplicates ? Array.from(linksSet) : linksArray;
		const toon = HtmlToToon.generateLinksToon(links);

		return { links, toon };
	}

	private static generateLinksToon(links: string[]): string {
		if (links.length === 0) {
			return 'lista_links[0]:';
		}

		let toon = `lista_links[${links.length}]:\n`;
		links.forEach((link) => {
			toon += `  - link: "${link}"\n`;
		});
		return toon.trim();
	}

	private static convertFullHtml(html: string): { toon: string } {
		const dom = new JSDOM(html);
		const doc = dom.window.document;

		// Extract basic structure
		const title = doc.querySelector('title')?.textContent || '';
		const headings = Array.from(doc.querySelectorAll('h1, h2, h3, h4, h5, h6')).map((h: Element) => ({
			level: h.tagName.toLowerCase(),
			text: h.textContent?.trim() || '',
		}));
		const paragraphs = Array.from(doc.querySelectorAll('p')).map((p: Element) => p.textContent?.trim() || '');

		// Generate TOON representation
		let toon = 'html_document:\n';

		if (title) {
			toon += `  title: "${title}"\n`;
		}

		if (headings.length > 0) {
			toon += `  headings[${headings.length}]:\n`;
			headings.forEach((h) => {
				toon += `    - level: "${h.level}"\n`;
				toon += `      text: "${h.text}"\n`;
			});
		}

		if (paragraphs.length > 0) {
			toon += `  paragraphs[${paragraphs.length}]:\n`;
			paragraphs.forEach((p) => {
				toon += `    - "${p}"\n`;
			});
		}

		return { toon: toon.trim() };
	}
}
