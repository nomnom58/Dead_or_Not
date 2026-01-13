"use client";

import { useState, useEffect, useRef } from "react";

interface Pair {
  pairAddress: string;
  baseSymbol: string;
  baseName: string;
  quoteSymbol: string;
  chainId: string;
  dexId: string;
  liquidityUSD: number;
  volume24h: number;
}

interface DetailData {
  pair: {
    pairAddress: string;
    chainId: string;
    dexId: string;
    baseSymbol: string;
  };
  metrics: {
    liquidityUSD: number;
    volume24h: number;
  };
  verdict: {
    verdict: string;
    confidence: number;
    reasons: string[];
  };
}

export default function Home() {
  const [query, setQuery] = useState("");
  const [pairs, setPairs] = useState<Pair[]>([]);
  const [loading, setLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedPair, setSelectedPair] = useState<Pair | null>(null);
  const [detailData, setDetailData] = useState<DetailData | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const debounceTimer = useRef<NodeJS.Timeout | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }

    if (!query.trim()) {
      setPairs([]);
      setShowSuggestions(false);
      return;
    }

    debounceTimer.current = setTimeout(async () => {
      console.log('Fetching search with query:', query);
      setLoading(true);
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
        if (response.ok) {
          const data = await response.json();
          console.log('Search response:', response.status, data);
          const pairsData = data.pairs || [];
          setPairs(pairsData);
          if (pairsData.length > 0) {
            setShowSuggestions(true);
          }
        } else {
          console.log('Search response error:', response.status);
          setPairs([]);
        }
      } catch (error) {
        console.error('Search error:', error);
        setPairs([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
    };
  }, [query]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };

    if (showSuggestions) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showSuggestions]);

  const handlePairClick = async (pair: Pair) => {
    setShowSuggestions(false);
    setSelectedPair(pair);
    setDetailLoading(true);
    try {
      const response = await fetch(`/api/detail?pair=${encodeURIComponent(pair.pairAddress)}&chainId=${encodeURIComponent(pair.chainId)}`);
      if (response.ok) {
        const data = await response.json();
        setDetailData(data);
      } else {
        setDetailData(null);
      }
    } catch (error) {
      setDetailData(null);
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex min-h-screen w-full max-w-3xl flex-col items-center justify-between py-32 px-16 bg-white dark:bg-black sm:items-start">
        <div className="flex flex-col items-center gap-6 text-center sm:items-start sm:text-left w-full">
          <h1 className="max-w-xs text-3xl font-semibold leading-10 tracking-tight text-black dark:text-zinc-50">
            Search Pairs
          </h1>
          <div className="w-full" ref={wrapperRef}>
            <div className="relative">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search for pairs..."
                className="w-full px-4 py-2 border border-black/[.08] dark:border-white/[.145] rounded-lg bg-white dark:bg-black text-black dark:text-zinc-50"
              />
              {loading && <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">Loading...</p>}
              {showSuggestions && query.trim().length > 0 && pairs.length > 0 && (
                <div className="absolute left-0 right-0 mt-2 bg-white border border-black/10 rounded-xl shadow-xl z-[50] max-h-80 overflow-y-auto">
                  {pairs.map((pair, idx) => (
                    <button
                      type="button"
                      key={`${pair.pairAddress}-${idx}`}
                      onMouseDown={(e) => { e.preventDefault(); handlePairClick(pair); }}
                      className="w-full text-left px-4 py-3 hover:bg-black/5"
                    >
                      <div className="text-sm flex flex-col gap-1">
                        <div className="font-medium">{pair.baseSymbol} / {pair.quoteSymbol} · {pair.baseName}</div>
                        <div className="text-zinc-600 dark:text-zinc-400">Chain: {pair.chainId}</div>
                        <div className="text-zinc-600 dark:text-zinc-400">Liquidity ${pair.liquidityUSD.toLocaleString()} · Vol 24h ${pair.volume24h.toLocaleString()}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {detailLoading && <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">Loading detail...</p>}
            {!detailLoading && detailData && selectedPair && (
              <div className="mt-4 p-4 border border-black/[.08] dark:border-white/[.145] rounded-lg">
                <div className="text-sm flex flex-col gap-2">
                  <div className="font-bold">{selectedPair.baseSymbol}/{selectedPair.quoteSymbol} · {selectedPair.baseName || selectedPair.baseSymbol}</div>
                  <div className="text-zinc-600 dark:text-zinc-400">Chain: {detailData.pair.chainId}</div>
                  <div className="text-zinc-600 dark:text-zinc-400">Liquidity ${detailData.metrics.liquidityUSD.toLocaleString()} · Vol 24h ${detailData.metrics.volume24h.toLocaleString()}</div>
                  <div className="mt-2">
                    <div className="font-medium">Verdict: {detailData.verdict.verdict} ({(detailData.verdict.confidence * 100).toFixed(0)}%)</div>
                    <div className="mt-1 text-zinc-600 dark:text-zinc-400">
                      <div className="font-medium">Reasons:</div>
                      <ul className="list-disc list-inside mt-1">
                        {detailData.verdict.reasons.map((reason, idx) => (
                          <li key={idx}>{reason}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
