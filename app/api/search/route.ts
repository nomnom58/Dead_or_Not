// Helper function to create JSON responses (replacing NextResponse)
const jsonResponse = (data: any, status = 200) => {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
};

/**
 * PHASE 4: Real Search Implementation
 * Endpoint: /api/search?q=string
 * 
 * Fetches real-time market pairs from DexScreener and maps them to 
 * the deterministic JSON shape required by the Phase 4 contract.
 */
export async function GET(request: Request) {
  // #region agent log
  fetch('http://127.0.0.1:7245/ingest/ac80b42e-9227-436b-bc88-d0f9555ca706',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'app/search/route.ts:10',message:'GET function called',data:{url:request.url},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
  // #endregion
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q');

  // If q is empty -> return 400 JSON error.
  if (!q) {
    // #region agent log
    fetch('http://127.0.0.1:7245/ingest/ac80b42e-9227-436b-bc88-d0f9555ca706',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'app/search/route.ts:15',message:'Missing query param, returning error response',data:{usingJsonResponse:true},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
    // #endregion
    return jsonResponse(
      { error: 'Search query parameter "q" is required.' }, 
      400
    );
  }

  try {
    // Fetch real data from DexScreener search endpoint.
    // Explicitly disabling cache to ensure fresh data ("No caching tricks").
    const response = await fetch(
      `https://api.dexscreener.com/latest/dex/search/?q=${encodeURIComponent(q)}`,
      { cache: 'no-store' }
    );
    
    if (!response.ok) {
      return jsonResponse(
        { error: 'Failed to retrieve data from market provider.' }, 
        502
      );
    }

    const data = await response.json();
    
    /**
     * RESPONSE JSON SHAPE:
     * {
     *   "query": string,
     *   "pairs": Array<{ pairAddress, baseSymbol, baseName, quoteSymbol, chainId, dexId, liquidityUSD, volume24h }>
     * }
     */
    const pairs = (data.pairs || []).map((p: any) => ({
      pairAddress: p.pairAddress,
      baseSymbol: p.baseToken?.symbol || '?',
      baseName: p.baseToken?.name || p.baseToken?.symbol || '?',
      quoteSymbol: p.quoteToken?.symbol || '',
      chainId: p.chainId,
      dexId: p.dexId,
      liquidityUSD: p.liquidity?.usd || 0,
      volume24h: p.volume?.h24 || 0
    }));

    return jsonResponse({
      query: q,
      pairs: pairs
    });

  } catch (error) {
    // Minimal, explicit error handling for server-side failures.
    console.error('DexScreener Search Error:', error);
    return jsonResponse(
      { error: 'Internal server error during search execution.' }, 
      500
    );
  }
}
