import { useCallback, useEffect, useMemo } from 'react';
import { formatPrice } from './services/binanceApi';
import { getLocalDbStatus } from './services/localPersistence';
import { getPaperAssetKey } from './services/paperTradingEngine';
import { INDICATOR_CATALOG } from './indicators/calculations';
import type { IndicatorId } from './indicators/types';
import {
  type DeddyClosedTrade,
  type DeddyOrderLine,
  refreshDeddyOrdersOverlay,
  setDeddyOrderOverlayData,
} from './vela/deddyOverlays';
import { useTerminalShellState } from './app/useTerminalShellState';
import { usePaperTradingState } from './app/usePaperTradingState';
import { useAccountWorkspaceState } from './app/useAccountWorkspaceState';
import { useAuthHydration } from './app/useAuthHydration';
import { useLocalRecovery } from './app/useLocalRecovery';
import { useWorkspacePersistence } from './app/useWorkspacePersistence';
import { useMarketData } from './app/useMarketData';
import { useChartActions } from './app/useChartActions';
import { useIndicatorWorkspace } from './app/useIndicatorWorkspace';
import { useAccountActions } from './app/useAccountActions';
import { usePaperTradingSync } from './app/usePaperTradingSync';
import { usePaperTradingActions } from './app/usePaperTradingActions';
import { AppScreen } from './components/AppScreen';

export default function App() {
  const shell = useTerminalShellState();
  const paper = usePaperTradingState();
  const account = useAccountWorkspaceState({
    candleColors: shell.candleColors,
    symbol: shell.symbol,
    market: shell.market,
    timeframe: shell.timeframe,
    pricePrecision: shell.pricePrecision,
    activeIndicators: shell.activeIndicators,
    finInstrument: shell.finInstrument,
  });

  // Listen to akun lokal state and attach real-time database lokal workspace listeners
  useAuthHydration({ shell, paper, account });

  // Continuous device-local persistence recovery loop
  useLocalRecovery({ shell, paper, account });

  // Workspace / indicators / watchlist / candle-color persistence pipelines
  const { flushIndicatorSyncNow } = useWorkspacePersistence({ shell, paper, account });

  // Binance market data loader + live stream & non-Binance catalog poller
  useMarketData({ shell, paper, account });

  const {
    handleLoadMoreHistory,
    handlePrefetchTimeframe,
    handleRetryChart,
    handleSelectAsset,
    handleSelectFinInstrument,
    handleVelaMarketChange,
    handleSelectTimeframe,
  } = useChartActions({ shell, account });

  const {
    handleAddIndicator,
    handleRemoveIndicator,
    handleToggleIndicatorVisibility,
    handleUpdateIndicatorParams,
  } = useIndicatorWorkspace({ shell, account });

  const {
    handleLocalSignIn,
    handleSignOut,
    isLocalSignedIn,
    favoriteTargets,
    effectiveWatchlist,
    isCurrentInWatchlist,
    handleToggleFavoriteAsset,
    handleToggleCurrentWatchlist,
    handleRemoveWatchlistItem,
    handleSelectWatchlistAsset,
    handleResetChartDefault,
  } = useAccountActions({ shell, account });

  const {
    symbol,
    market,
    timeframe,
    candles,
    candlesContextKey,
    liveVerifiedContextKey,
    liveVerifiedTickerKey,
    ticker,
    finInstrument,
    pricePrecision,
    tickSize,
    loading,
    error,
    activeScreen,
    navigateMainScreen,
    setIsQuickActionsOpen,
    openAssetSearch,
    setAssetHomeView,
    assetHomeView,
    streamStatus,
    setEditingIndicatorId,
    isIndicatorsOpen,
    setIsIndicatorsOpen,
    isCandleColorOpen,
    setIsCandleColorOpen,
    candleColors,
    setCandleColors,
    setCrosshairEnabled,
    crosshairEnabled,
    isAccountOpen,
    setIsAccountOpen,
    isQuickActionsOpen,
    isEngineInfoOpen,
    setIsEngineInfoOpen,
    isSearchOpen,
    setIsSearchOpen,
    isTradeWorkspaceOpen,
    searchMode,
    searchProvider,
    searchInitialQuery,
    setFinInstrument,
    screenTransition,
    editingIndicatorId,
    chartHandleRef,
    appRootRef,
    userMutatedCandleColorsRef,
    activeIndicators,
  } = shell;
  const {
    paperBalance,
    paperInitialBalance,
    paperOrders,
    paperLivePrices,
    latestCandlesMetaRef,
  } = paper;
  const { user, authLoading, syncStatus, syncError, localNotice, supportedTimeframes } = account;

  const expectedCandlesKey = `${symbol}:${market}:${timeframe}`;
  const expectedTickerKey = `${symbol}:${market}`;
  const hasMatchedCandles = candlesContextKey === expectedCandlesKey && candles.length > 0;
  const hasVerifiedCandlesPrice = hasMatchedCandles && liveVerifiedContextKey === expectedCandlesKey;
  const activeTicker =
    ticker?.value.symbol === symbol && ticker.market === market ? ticker.value : null;
  const hasVerifiedTickerPrice =
    Boolean(activeTicker) && liveVerifiedTickerKey === expectedTickerKey;
  // Harga acuan aset aktif: candle terakhir chart (terverifikasi live) lebih dulu, agar
  // PnL/nilai order mengikuti harga chart; ticker hanya fallback.
  const currentPrice =
    (hasVerifiedCandlesPrice ? candles[candles.length - 1].close : undefined) ??
    activeTicker?.lastPrice ??
    (hasMatchedCandles ? candles[candles.length - 1].close : undefined) ??
    0;
  if (hasMatchedCandles) {
    latestCandlesMetaRef.current = {
      assetKey: getPaperAssetKey(symbol, market, finInstrument?.sourceId),
      candles,
    };
  }
  const isUp = (activeTicker?.priceChangePercent ?? 0) >= 0;

  // Paper trading live sync (candle backup, commit echo, auto-settle, off-chart poller)
  usePaperTradingSync({
    shell,
    paper,
    account,
    isLocalSignedIn,
    hasMatchedCandles,
    hasVerifiedTickerPrice,
    hasVerifiedCandlesPrice,
    currentPrice,
  });

  const {
    handleUpdatePaperBalance,
    handleOpenPaperOrder,
    handleClosePaperOrder,
    handleCloseAllPaperOrders,
    handleUpdatePaperOrderTargets,
    handleUpdateAssetPaperOrderTargets,
  } = usePaperTradingActions({ shell, paper, account, currentPrice });

  const openPaperOrders = useMemo(
    () => paperOrders.filter((o) => o.status === 'open'),
    [paperOrders]
  );
  const openPaperOrdersCount = openPaperOrders.length;

  // Garis harga order paper-trading untuk overlay chart Vela di seluruh penyedia API aktif.
  const velaOrderLines = useMemo<DeddyOrderLine[]>(() => {
    const activeKey = getPaperAssetKey(symbol, market, finInstrument?.sourceId);
    const lines: DeddyOrderLine[] = [];
    for (const o of openPaperOrders) {
      if (getPaperAssetKey(o.symbol, o.market, o.sourceId) !== activeKey) continue;
      const side = o.side === 'SHORT' ? 'sell' : 'buy';
      if (o.entryPrice > 0) {
        lines.push({ price: o.entryPrice, side, label: `${side === 'buy' ? 'BUY' : 'SELL'} ENTRY` });
      }
      if (o.takeProfit && o.takeProfit > 0) {
        lines.push({ price: o.takeProfit, label: 'TP', color: '#22C58B', showText: true });
      }
      if (o.stopLoss && o.stopLoss > 0) {
        lines.push({ price: o.stopLoss, label: 'SL', color: '#E5484D', showText: true });
      }
      if (o.liquidationPrice && o.liquidationPrice > 0) {
        // Likuidasi hanya teks, tanpa garis harga.
        lines.push({
          price: o.liquidationPrice,
          label: 'LIQ',
          color: '#EAB354',
          showText: true,
          textOnly: true,
        });
      }
    }
    return lines;
  }, [openPaperOrders, symbol, market, finInstrument?.sourceId]);

  // Data overlay order di chart Vela untuk aset aktif: posisi terbuka per sisi (label
  // label panah BUY/SELL menempel di harga entry) dan order yang sudah ditutup
  // (garis harga buka → harga tutup). 1 lot = 1 unit aset, sama dengan engine trading.
  useEffect(() => {
    const activeKey = getPaperAssetKey(symbol, market, finInstrument?.sourceId);
    const groups = new Map<'buy' | 'sell', { lots: number; notional: number; margin: number }>();
    for (const o of openPaperOrders) {
      if (getPaperAssetKey(o.symbol, o.market, o.sourceId) !== activeKey) continue;
      const side = o.side === 'SHORT' ? 'sell' : 'buy';
      const group = groups.get(side) ?? { lots: 0, notional: 0, margin: 0 };
      group.lots += o.quantity;
      group.notional += o.entryPrice * o.quantity;
      group.margin += Number.isFinite(o.marginUsd) && o.marginUsd > 0 ? o.marginUsd : 0;
      groups.set(side, group);
    }
    const positions = [...groups.entries()].map(([side, g]) => ({
      side,
      lots: g.lots,
      avgEntryPrice: g.lots > 0 ? g.notional / g.lots : 0,
      marginUsd: g.margin,
    }));
    const closedTrades: DeddyClosedTrade[] = paperOrders
      .filter(
        (o) =>
          o.status === 'closed' &&
          (o.exitPrice ?? 0) > 0 &&
          Number.isFinite(o.openedAtMs) &&
          Number.isFinite(o.closedAtMs) &&
          getPaperAssetKey(o.symbol, o.market, o.sourceId) === activeKey,
      )
      .sort((a, b) => (b.closedAtMs ?? 0) - (a.closedAtMs ?? 0))
      .slice(0, 40)
      .map((o) => ({
        orderId: o.orderId,
        side: o.side === 'SHORT' ? ('sell' as const) : ('buy' as const),
        lots: o.quantity,
        entryPrice: o.entryPrice,
        exitPrice: o.exitPrice ?? o.entryPrice,
        openedAtMs: o.openedAtMs,
        closedAtMs: o.closedAtMs ?? o.openedAtMs,
        pnlUsd: Number.isFinite(o.realizedPnlUsd) ? o.realizedPnlUsd : 0,
      }));
    setDeddyOrderOverlayData({ positions, closedTrades, pricePrecision });
    refreshDeddyOrdersOverlay();
  }, [openPaperOrders, paperOrders, symbol, market, finInstrument?.sourceId, pricePrecision]);

  useEffect(() => {
    const nextTitle =
      currentPrice > 0
        ? `${formatPrice(currentPrice, pricePrecision)} · ${symbol} | Deddy Super Terminal`
        : `${symbol} | Deddy Super Terminal`;
    if (document.title !== nextTitle) {
      document.title = nextTitle;
    }
  }, [currentPrice, pricePrecision, symbol]);

  const handleOpenVelaIndicatorSettings = useCallback(
    (info: {
      instanceId: string | null;
      id: IndicatorId;
      params: Record<string, number | boolean | string>;
      visible: boolean;
    }): string | null => {
      const def = INDICATOR_CATALOG.find((d) => d.id === info.id);
      if (!def) return null;
      const list = shell.latestIndicatorsRef.current;
      let target = info.instanceId
        ? list.find((i) => i.instanceId === info.instanceId)
        : undefined;
      if (!target && !def.allowMultiple) {
        target = list.find((i) => i.id === info.id);
      }
      if (!target) {
        handleAddIndicator(def);
        const after = shell.latestIndicatorsRef.current;
        target = [...after].reverse().find((i) => i.id === info.id);
        if (target && Object.keys(info.params).length > 0) {
          handleUpdateIndicatorParams(target.instanceId, info.params);
        }
        if (target && target.visible !== info.visible) {
          handleToggleIndicatorVisibility(target.instanceId);
        }
      }
      if (!target) return null;
      setEditingIndicatorId(target.instanceId);
      setIsIndicatorsOpen(true);
      return target.instanceId;
    },
    [
      shell.latestIndicatorsRef,
      handleAddIndicator,
      handleUpdateIndicatorParams,
      handleToggleIndicatorVisibility,
      setEditingIndicatorId,
      setIsIndicatorsOpen,
    ],
  );

  const handleSyncVelaIndicatorVisibility = useCallback(
    (instanceId: string, visible: boolean) => {
      const target = shell.latestIndicatorsRef.current.find(
        (i) => i.instanceId === instanceId,
      );
      if (target && target.visible !== visible) {
        handleToggleIndicatorVisibility(instanceId);
      }
    },
    [shell.latestIndicatorsRef, handleToggleIndicatorVisibility],
  );

  const localDbRuntimeStatus = getLocalDbStatus();
  return (
    <AppScreen
      appRootRef={appRootRef}
      activeScreen={activeScreen}
      navigateMainScreen={navigateMainScreen}
      openPaperOrdersCount={openPaperOrdersCount}
      openPaperOrders={openPaperOrders}
      setIsQuickActionsOpen={setIsQuickActionsOpen}
      openAssetSearch={openAssetSearch}
      searchProvider={searchProvider}
      searchInitialQuery={searchInitialQuery}
      symbol={symbol}
      finInstrument={finInstrument}
      setFinInstrument={setFinInstrument}
      market={market}
      handleToggleCurrentWatchlist={handleToggleCurrentWatchlist}
      isCurrentInWatchlist={isCurrentInWatchlist}
      setAssetHomeView={setAssetHomeView}
      favoriteTargets={favoriteTargets}
      currentPrice={currentPrice}
      activeTicker={activeTicker}
      isUp={isUp}
      streamStatus={streamStatus}
      setEditingIndicatorId={setEditingIndicatorId}
      isIndicatorsOpen={isIndicatorsOpen}
      setIsIndicatorsOpen={setIsIndicatorsOpen}
      activeIndicators={activeIndicators}
      isCandleColorOpen={isCandleColorOpen}
      setIsCandleColorOpen={setIsCandleColorOpen}
      candleColors={candleColors}
      user={user}
      syncStatus={syncStatus}
      syncError={syncError}
      localNotice={localNotice}
      setCrosshairEnabled={setCrosshairEnabled}
      crosshairEnabled={crosshairEnabled}
      handleResetChartDefault={handleResetChartDefault}
      isAccountOpen={isAccountOpen}
      setIsAccountOpen={setIsAccountOpen}
      velaOrderLines={velaOrderLines}
      handleVelaMarketChange={handleVelaMarketChange}
      handleOpenVelaIndicatorSettings={handleOpenVelaIndicatorSettings}
      handleSyncVelaIndicatorVisibility={handleSyncVelaIndicatorVisibility}
      chartHandleRef={chartHandleRef}
      timeframe={timeframe}
      supportedTimeframes={supportedTimeframes}
      candles={candles}
      candlesContextKey={candlesContextKey}
      pricePrecision={pricePrecision}
      tickSize={tickSize}
      loading={loading}
      error={error}
      handleSelectTimeframe={handleSelectTimeframe}
      handlePrefetchTimeframe={handlePrefetchTimeframe}
      handleLoadMoreHistory={handleLoadMoreHistory}
      handleRetryChart={handleRetryChart}
      handleToggleFavoriteAsset={handleToggleFavoriteAsset}
      handleSelectAsset={handleSelectAsset}
      assetHomeView={assetHomeView}
      authLoading={authLoading}
      localDbRuntimeStatus={localDbRuntimeStatus}
      paperBalance={paperBalance}
      paperInitialBalance={paperInitialBalance}
      paperOrders={paperOrders}
      paperLivePrices={paperLivePrices}
      handleUpdatePaperBalance={handleUpdatePaperBalance}
      isQuickActionsOpen={isQuickActionsOpen}
      isEngineInfoOpen={isEngineInfoOpen}
      setIsEngineInfoOpen={setIsEngineInfoOpen}
      isSearchOpen={isSearchOpen}
      setIsSearchOpen={setIsSearchOpen}
      searchMode={searchMode}
      handleSelectFinInstrument={handleSelectFinInstrument}
      handleAddIndicator={handleAddIndicator}
      handleRemoveIndicator={handleRemoveIndicator}
      handleToggleIndicatorVisibility={handleToggleIndicatorVisibility}
      handleUpdateIndicatorParams={handleUpdateIndicatorParams}
      flushIndicatorSyncNow={flushIndicatorSyncNow}
      editingIndicatorId={editingIndicatorId}
      userMutatedCandleColorsRef={userMutatedCandleColorsRef}
      setCandleColors={setCandleColors}
      effectiveWatchlist={effectiveWatchlist}
      handleLocalSignIn={handleLocalSignIn}
      handleSignOut={handleSignOut}
      handleSelectWatchlistAsset={handleSelectWatchlistAsset}
      handleRemoveWatchlistItem={handleRemoveWatchlistItem}
      isTradeWorkspaceOpen={isTradeWorkspaceOpen}
      handleOpenPaperOrder={handleOpenPaperOrder}
      handleClosePaperOrder={handleClosePaperOrder}
      handleCloseAllPaperOrders={handleCloseAllPaperOrders}
      handleUpdatePaperOrderTargets={handleUpdatePaperOrderTargets}
      handleUpdateAssetPaperOrderTargets={handleUpdateAssetPaperOrderTargets}
      screenTransition={screenTransition}
    />
  );
}
