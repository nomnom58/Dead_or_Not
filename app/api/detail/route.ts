import { NextResponse } from 'next/server';

/**
 * PHASE 4: Real Detail Implementation
 * Endpoint: /api/detail?pair=<pairAddress>&chainId=<chainId> or /api/detail?pair=<chainId>/<address>
 * 
 * Fetches specific market data from DexScreener and calculates a deterministic 
 * "verdict" based on Liquidity/Volume ratios.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const pairParam = searchParams.get('pair');
  const chainIdParam = searchParams.get('chainId');

  // If pair is missing -> return 400 JSON error.
  if (!pairParam) {
    return NextResponse.json(
      { error: 'Query parameter "pair" is required.' }, 
      { status: 400 }
    );
  }

  try {
    // DexScreener API requires chainId/address format: GET /latest/dex/pairs/<chainId>/<pairAddress>
    // Determine chainId and pairAddress:
    let chainId: string;
    let pairAddress: string;
    
    if (chainIdParam) {
      // Explicit chainId provided
      chainId = chainIdParam;
      pairAddress = pairParam;
    } else if (pairParam.includes('/')) {
      // Already in chainId/address format
      const parts = pairParam.split('/');
      chainId = parts[0];
      pairAddress = parts.slice(1).join('/');
    } else if (pairParam.startsWith('0x')) {
      // EVM address detected - hardcode fantom for now
      chainId = 'fantom';
      pairAddress = pairParam;
    } else {
      // Fallback: assume fantom for unknown format
      chainId = 'fantom';
      pairAddress = pairParam;
    }
    
    const fetchUrl = `https://api.dexscreener.com/latest/dex/pairs/${chainId}/${pairAddress}`;
    
    // Assumption: No caching to ensure fresh on-chain data.
    const response = await fetch(fetchUrl, { cache: 'no-store' });
    
    if (!response.ok) {
      return NextResponse.json(
        { 
          error: 'Failed to retrieve pair data from market provider.',
          upstreamStatus: response.status,
          url: fetchUrl
        }, 
        { status: 502 }
      );
    }

    const data = await response.json();
    const pair = data.pairs?.[0];

    // If pair not found -> return 404 with UNKNOWN verdict
    if (!pair) {
      return NextResponse.json({
        pair: null,
        metrics: null,
        verdict: {
          verdict: 'UNKNOWN',
          confidence: 0,
          reasons: ['Market pair not found on provider.']
        }
      }, { status: 404 });
    }

    const liq = pair.liquidity?.usd || 0;
    const vol = pair.volume?.h24 || 0;
    const ratio = liq > 0 ? vol / liq : 0;

    /**
     * VERDICT LOGIC (Simplified from Phase 3)
     * Ratio >= 0.1 -> OK (Active enough to trade)
     * Ratio < 0.1 -> RISKY (Low activity/stagnant)
     */
    let status: 'OK' | 'RISKY' | 'UNKNOWN' = 'RISKY';
    const reasons: string[] = [];

    if (liq === 0) {
      status = 'RISKY';
      reasons.push('Zero liquidity detected in the pool.');
    } else if (ratio >= 0.1) {
      status = 'OK';
      reasons.push('Trading volume is healthy relative to liquidity depth.');
    } else {
      status = 'RISKY';
      reasons.push('Low trading velocity; market may be stagnant.');
    }

    // Secondary risk factors
    if (pair.priceChange?.h24 < -20) {
      reasons.push('High sell pressure in the last 24 hours.');
    }

    // Confidence: Simple normalization where 0.5 ratio is 100% confidence for OK
    const confidence = liq === 0 ? 1 : Math.min(ratio * 2, 1.0);

    return NextResponse.json({
      pair: {
        pairAddress: pair.pairAddress,
        chainId: pair.chainId,
        dexId: pair.dexId,
        baseSymbol: pair.baseToken?.symbol || '?'
      },
      metrics: {
        liquidityUSD: liq,
        volume24h: vol
      },
      verdict: {
        verdict: status,
        confidence: parseFloat(confidence.toFixed(2)),
        reasons: reasons
      }
    });

  } catch (error) {
    console.error('DexScreener Detail Error:', error);
    return NextResponse.json(
      { error: 'Internal server error during data retrieval.' }, 
      { status: 500 }
    );
  }
}
