/**
 * Web Search Module (Stub)
 * 
 * This is a placeholder for web search functionality.
 * Implement with your preferred search provider:
 * - Tavily (AI-optimized)
 * - Serper (Google Search API)
 * - Bing Search API
 * - SearXNG (self-hosted)
 */

/**
 * Search the web for information
 * 
 * @param {string} query - The search query
 * @param {Object} options - Search options
 * @param {number} options.maxResults - Maximum number of results
 * @returns {Promise<Array>} - Array of search results
 */
export async function searchWeb(query, options = {}) {
  const { maxResults = 5 } = options;

  // Check if we have a search provider configured
  const provider = getConfiguredProvider();
  
  if (!provider) {
    console.warn('No search provider configured. Returning empty results.');
    return [];
  }

  try {
    switch (provider) {
      case 'tavily':
        return await searchTavily(query, maxResults);
      case 'serper':
        return await searchSerper(query, maxResults);
      default:
        return [];
    }
  } catch (error) {
    console.error('Search failed:', error);
    return [];
  }
}

/**
 * Determine which search provider is configured
 */
function getConfiguredProvider() {
  if (process.env.TAVILY_API_KEY) {
    return 'tavily';
  }
  if (process.env.SERPER_API_KEY) {
    return 'serper';
  }
  return null;
}

/**
 * Search using Tavily API
 */
async function searchTavily(query, maxResults) {
  const response = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      api_key: process.env.TAVILY_API_KEY,
      query,
      max_results: maxResults,
      include_answer: false,
      include_raw_content: false,
    }),
  });

  if (!response.ok) {
    throw new Error(`Tavily search failed: ${response.statusText}`);
  }

  const data = await response.json();
  
  return data.results?.map((result) => ({
    title: result.title,
    url: result.url,
    snippet: result.content,
    score: result.score,
  })) || [];
}

/**
 * Search using Serper API (Google Search)
 */
async function searchSerper(query, maxResults) {
  const response = await fetch('https://google.serper.dev/search', {
    method: 'POST',
    headers: {
      'X-API-KEY': process.env.SERPER_API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      q: query,
      num: maxResults,
    }),
  });

  if (!response.ok) {
    throw new Error(`Serper search failed: ${response.statusText}`);
  }

  const data = await response.json();
  
  return data.organic?.map((result) => ({
    title: result.title,
    url: result.link,
    snippet: result.snippet,
  })) || [];
}

/**
 * Check if search is available
 */
export function isSearchAvailable() {
  return getConfiguredProvider() !== null;
}

/**
 * Get search provider info for UI
 */
export function getSearchProviderInfo() {
  const provider = getConfiguredProvider();
  
  if (!provider) {
    return {
      available: false,
      provider: null,
      message: 'No search provider configured. Add TAVILY_API_KEY or SERPER_API_KEY to enable web search.',
    };
  }

  return {
    available: true,
    provider,
    message: `Web search enabled via ${provider}`,
  };
}

