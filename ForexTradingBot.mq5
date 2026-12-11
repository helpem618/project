
//+------------------------------------------------------------------+
//|                                              ForexTradingBot.mq5 |
//|                                    Copyright 2024, Your Company |
//|                                             https://www.mql5.com |
//+------------------------------------------------------------------+
#property copyright "Copyright 2024, Your Company"
#property link      "https://www.mql5.com"
#property version   "2.10"
#property strict

#include "../Include/ForexBotConfig.mqh"

//--- Input Parameters
input group "=== Risk Management ==="
input double   RiskPercent = 2.0;           // Risk per trade (%)
input double   RiskRewardRatio = 3.0;       // Risk:Reward ratio (1:3)
input int      MaxDailyTrades = 5;          // Maximum trades per day
input bool     RequireUserConsent = true;   // Require user confirmation before trade
input bool     ShowDetailedTradeInfo = true; // Show detailed trade info in confirmation
input int      ConfirmationTimeoutSec = 30; // Confirmation timeout (seconds)

input group "=== Trading Strategy ==="
input ENUM_TIMEFRAMES TrendTimeframe = PERIOD_H1;    // Trend analysis timeframe
input ENUM_TIMEFRAMES ScalpTimeframe = PERIOD_M5;    // Scalping timeframe
input int      TrendMA_Period = 50;         // Trend MA period
input int      FastMA_Period = 10;          // Fast MA for scalping
input int      SlowMA_Period = 20;          // Slow MA for scalping
input int      RSI_Period = 14;             // RSI period
input double   RSI_Oversold = 30;           // RSI oversold level
input double   RSI_Overbought = 70;         // RSI overbought level

input group "=== MACD Settings ==="
input int      MACD_FastEMA = 12;           // MACD Fast EMA period
input int      MACD_SlowEMA = 26;           // MACD Slow EMA period
input int      MACD_Signal = 9;             // MACD Signal period
input ENUM_APPLIED_PRICE MACD_Price = PRICE_CLOSE; // MACD Applied price

input group "=== Advanced Trend Analysis ==="
input int      TrendConfirmBars = 3;        // Bars to confirm trend
input double   TrendStrengthThreshold = 0.0001; // Minimum trend strength
input bool     UseMultiTimeframeAnalysis = true; // Use multiple timeframes

input group "=== Scalping Settings ==="
input double   ScalpingSpreadLimit = 3.0;   // Maximum spread for scalping (points)
input int      ScalpingMinVolume = 100;     // Minimum tick volume for scalping
input bool     UseVolumeFilter = true;      // Use volume filtering
input double   VolatilityThreshold = 0.0005; // Minimum volatility for scalping

input group "=== Position Management ==="
input double   MinLotSize = 0.01;           // Minimum lot size
input double   MaxLotSize = 1.0;            // Maximum lot size
input int      MagicNumber = 123456;        // Magic number for identification
input bool     UseTrailingStop = true;      // Use trailing stop
input double   TrailingStopDistance = 20;   // Trailing stop distance (points)

//--- Global Variables
CTrade         trade;
CPositionInfo  position;
CSymbolInfo    symbol;
CAccountInfo   account;

// User Confirmation Variables
bool           awaitingUserConfirmation = false;
TRADE_SIGNAL   pendingSignal = SIGNAL_NONE;
datetime       confirmationStartTime = 0;

// H1 Trend Analysis Indicators
int            trendMA_handle;
int            trendMACD_handle;
int            trendRSI_handle;

// M5 Scalping Indicators
int            fastMA_handle;
int            slowMA_handle;
int            scalpRSI_handle;
int            scalpMACD_handle;
int            atr_handle;

// Indicator Buffers
double         trendMA_buffer[];
double         trendMACD_main[];
double         trendMACD_signal[];
double         trendRSI_buffer[];

double         fastMA_buffer[];
double         slowMA_buffer[];
double         scalpRSI_buffer[];
double         scalpMACD_main[];
double         scalpMACD_signal[];
double         atr_buffer[];

// Trading Variables
int            dailyTradeCount = 0;
datetime       lastTradeDate = 0;
datetime       lastScalpTime = 0;
double         lastTrendMA = 0;
TREND_DIRECTION currentTrend = TREND_NONE;

//+------------------------------------------------------------------+
//| Expert initialization function                                   |
//+------------------------------------------------------------------+
int OnInit()
{
    CBotLogger::SetPrefix("ForexBot v2.0");
    CBotLogger::Info("Forex Trading Bot başlatılıyor...");
    
    // Symbol ve account bilgilerini ayarla
    if(!symbol.Name(_Symbol))
    {
        CBotLogger::Error("Sembol bilgisi alınamadı: " + _Symbol);
        return INIT_FAILED;
    }
    
    // H1 Trend Analysis Indicators
    trendMA_handle = iMA(_Symbol, TrendTimeframe, TrendMA_Period, 0, MODE_SMA, PRICE_CLOSE);
    trendMACD_handle = iMACD(_Symbol, TrendTimeframe, MACD_FastEMA, MACD_SlowEMA, MACD_Signal, MACD_Price);
    trendRSI_handle = iRSI(_Symbol, TrendTimeframe, RSI_Period, PRICE_CLOSE);
    
    // M5 Scalping Indicators
    fastMA_handle = iMA(_Symbol, ScalpTimeframe, FastMA_Period, 0, MODE_EMA, PRICE_CLOSE);
    slowMA_handle = iMA(_Symbol, ScalpTimeframe, SlowMA_Period, 0, MODE_EMA, PRICE_CLOSE);
    scalpRSI_handle = iRSI(_Symbol, ScalpTimeframe, RSI_Period, PRICE_CLOSE);
    scalpMACD_handle = iMACD(_Symbol, ScalpTimeframe, MACD_FastEMA, MACD_SlowEMA, MACD_Signal, MACD_Price);
    atr_handle = iATR(_Symbol, ScalpTimeframe, 14);
    
    // Handle kontrolü
    if(trendMA_handle == INVALID_HANDLE || trendMACD_handle == INVALID_HANDLE || 
       trendRSI_handle == INVALID_HANDLE || fastMA_handle == INVALID_HANDLE || 
       slowMA_handle == INVALID_HANDLE || scalpRSI_handle == INVALID_HANDLE ||
       scalpMACD_handle == INVALID_HANDLE || atr_handle == INVALID_HANDLE)
    {
        CBotLogger::Error("İndikatör handle'ları oluşturulamadı!");
        return INIT_FAILED;
    }
    
    // Array'leri time series olarak ayarla
    ArraySetAsSeries(trendMA_buffer, true);
    ArraySetAsSeries(trendMACD_main, true);
    ArraySetAsSeries(trendMACD_signal, true);
    ArraySetAsSeries(trendRSI_buffer, true);
    
    ArraySetAsSeries(fastMA_buffer, true);
    ArraySetAsSeries(slowMA_buffer, true);
    ArraySetAsSeries(scalpRSI_buffer, true);
    ArraySetAsSeries(scalpMACD_main, true);
    ArraySetAsSeries(scalpMACD_signal, true);
    ArraySetAsSeries(atr_buffer, true);
    
    // Trade nesnesini ayarla
    trade.SetExpertMagicNumber(MagicNumber);
    trade.SetDeviationInPoints(10);
    trade.SetTypeFilling(ORDER_FILLING_FOK);
    
    // İlk trend analizi
    Sleep(1000); // İndikatörlerin hazır olması için bekle
    if(UpdateIndicatorData())
    {
        currentTrend = AnalyzeTrendDirection();
        CBotLogger::Info("İlk trend analizi: " + EnumToString(currentTrend));
    }
    
    CBotLogger::Info("Bot başarıyla başlatıldı");
    CBotLogger::Info("Trend Timeframe: " + CBotUtils::TimeframeToString(TrendTimeframe));
    CBotLogger::Info("Scalp Timeframe: " + CBotUtils::TimeframeToString(ScalpTimeframe));
    CBotLogger::Info("Kullanıcı onayı: " + (RequireUserConsent ? "Aktif" : "Pasif"));
    CBotLogger::Info("Multi-timeframe analiz: " + (UseMultiTimeframeAnalysis ? "Aktif" : "Pasif"));
    
    return INIT_SUCCEEDED;
}

//+------------------------------------------------------------------+
//| Expert deinitialization function                                 |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
    CBotLogger::Info("Forex Trading Bot durduruluyor...");
    CBotLogger::Info("Durdurma sebebi: " + IntegerToString(reason));
    
    // H1 Trend Indicators
    if(trendMA_handle != INVALID_HANDLE) IndicatorRelease(trendMA_handle);
    if(trendMACD_handle != INVALID_HANDLE) IndicatorRelease(trendMACD_handle);
    if(trendRSI_handle != INVALID_HANDLE) IndicatorRelease(trendRSI_handle);
    
    // M5 Scalping Indicators
    if(fastMA_handle != INVALID_HANDLE) IndicatorRelease(fastMA_handle);
    if(slowMA_handle != INVALID_HANDLE) IndicatorRelease(slowMA_handle);
    if(scalpRSI_handle != INVALID_HANDLE) IndicatorRelease(scalpRSI_handle);
    if(scalpMACD_handle != INVALID_HANDLE) IndicatorRelease(scalpMACD_handle);
    if(atr_handle != INVALID_HANDLE) IndicatorRelease(atr_handle);
    
    CBotLogger::Info("Bot başarıyla durduruldu");
}

//+------------------------------------------------------------------+
//| Expert tick function                                             |
//+------------------------------------------------------------------+
void OnTick()
{
    // Yeni bar kontrolü (M5 için)
    static datetime lastScalpBar = 0;
    static datetime lastTrendBar = 0;
    
    datetime currentScalpBar = iTime(_Symbol, ScalpTimeframe, 0);
    datetime currentTrendBar = iTime(_Symbol, TrendTimeframe, 0);
    
    bool newScalpBar = (currentScalpBar != lastScalpBar);
    bool newTrendBar = (currentTrendBar != lastTrendBar);
    
    if(!newScalpBar && !newTrendBar)
        return;
    
    lastScalpBar = currentScalpBar;
    lastTrendBar = currentTrendBar;
    
    // Günlük trade sayısını sıfırla
    ResetDailyTradeCount();
    
    // Market durumunu kontrol et
    if(!IsMarketSuitableForTrading())
        return;
    
    // İndikatör verilerini güncelle
    if(!UpdateIndicatorData())
        return;
    
    // Trend analizi (H1 bar değiştiğinde)
    if(newTrendBar)
    {
        TREND_DIRECTION newTrend = AnalyzeTrendDirection();
        if(newTrend != currentTrend)
        {
            currentTrend = newTrend;
            CBotLogger::Info("Trend değişti: " + EnumToString(currentTrend));
        }
    }
    
    // Mevcut pozisyonu kontrol et
    if(HasOpenPosition())
    {
        ManageOpenPosition();
        return;
    }
    
    // Kullanıcı onayı bekleniyorsa timeout kontrolü
    if(awaitingUserConfirmation)
    {
        if(TimeCurrent() - confirmationStartTime > ConfirmationTimeoutSec)
        {
            CBotLogger::Warning("Kullanıcı onayı timeout - işlem iptal edildi");
            awaitingUserConfirmation = false;
            pendingSignal = SIGNAL_NONE;
        }
        return; // Onay beklenirken yeni sinyal aranmaz
    }
    
    // Scalping sinyali ara (M5 bar değiştiğinde)
    if(newScalpBar)
    {
        TRADE_SIGNAL signal = AnalyzeScalpingOpportunity();
        
        if(signal != SIGNAL_NONE)
        {
            if(RequireUserConsent)
            {
                InitiateUserConfirmation(signal);
            }
            else
            {
                ExecuteTrade(signal);
            }
        }
    }
}

//+------------------------------------------------------------------+
//| Gelişmiş H1 Trend Analizi                                       |
//+------------------------------------------------------------------+
TREND_DIRECTION AnalyzeTrendDirection()
{
    if(ArraySize(trendMA_buffer) < TrendConfirmBars + 1 || 
       ArraySize(trendMACD_main) < 2 || ArraySize(trendRSI_buffer) < 1)
        return TREND_NONE;
    
    double currentPrice = symbol.Bid();
    double trendMA = trendMA_buffer[0];
    
    // 1. Moving Average Trend Analysis
    bool maTrendUp = true;
    bool maTrendDown = true;
    
    for(int i = 0; i < TrendConfirmBars; i++)
    {
        if(trendMA_buffer[i] <= trendMA_buffer[i+1])
            maTrendUp = false;
        if(trendMA_buffer[i] >= trendMA_buffer[i+1])
            maTrendDown = false;
    }
    
    // 2. MACD Trend Confirmation
    double macdMain = trendMACD_main[0];
    double macdSignal = trendMACD_signal[0];
    double macdPrev = trendMACD_main[1];
    
    bool macdBullish = (macdMain > macdSignal) && (macdMain > macdPrev);
    bool macdBearish = (macdMain < macdSignal) && (macdMain < macdPrev);
    
    // 3. RSI Trend Filter
    double rsi = trendRSI_buffer[0];
    bool rsiNeutral = (rsi > 30 && rsi < 70);
    
    // 4. Price Position Relative to MA
    bool priceAboveMA = currentPrice > trendMA;
    bool priceBelowMA = currentPrice < trendMA;
    
    // 5. Trend Strength Check
    double trendStrength = MathAbs(trendMA_buffer[0] - trendMA_buffer[TrendConfirmBars]) / symbol.Point();
    bool strongTrend = trendStrength > TrendStrengthThreshold / symbol.Point();
    
    // Multi-timeframe analysis
    TREND_DIRECTION higherTF_trend = TREND_NONE;
    if(UseMultiTimeframeAnalysis)
    {
        higherTF_trend = GetHigherTimeframeTrend();
    }
    
    // Combine all signals
    if(maTrendUp && macdBullish && priceAboveMA && rsiNeutral && strongTrend)
    {
        if(!UseMultiTimeframeAnalysis || higherTF_trend != TREND_DOWN)
        {
            CBotLogger::Debug("Güçlü yükseliş trendi tespit edildi");
            return TREND_UP;
        }
    }
    
    if(maTrendDown && macdBearish && priceBelowMA && rsiNeutral && strongTrend)
    {
        if(!UseMultiTimeframeAnalysis || higherTF_trend != TREND_UP)
        {
            CBotLogger::Debug("Güçlü düşüş trendi tespit edildi");
            return TREND_DOWN;
        }
    }
    
    return TREND_NONE;
}

//+------------------------------------------------------------------+
//| Gelişmiş M5 Scalping Analizi                                    |
//+------------------------------------------------------------------+
TRADE_SIGNAL AnalyzeScalpingOpportunity()
{
    // Günlük maksimum trade sayısını kontrol et
    if(dailyTradeCount >= MaxDailyTrades)
        return SIGNAL_NONE;
    
    // Trend yönü kontrolü
    if(currentTrend == TREND_NONE)
        return SIGNAL_NONE;
    
    // Market koşulları kontrolü
    if(!IsScalpingConditionsMet())
        return SIGNAL_NONE;
    
    // İndikatör verilerini kontrol et
    if(ArraySize(fastMA_buffer) < 3 || ArraySize(slowMA_buffer) < 3 || 
       ArraySize(scalpRSI_buffer) < 2 || ArraySize(scalpMACD_main) < 2)
        return SIGNAL_NONE;
    
    // 1. MA Crossover Analysis
    bool fastAboveSlow = fastMA_buffer[0] > slowMA_buffer[0];
    bool fastWasAboveSlow = fastMA_buffer[1] > slowMA_buffer[1];
    bool maCrossUp = fastAboveSlow && !fastWasAboveSlow;
    bool maCrossDown = !fastAboveSlow && fastWasAboveSlow;
    
    // 2. MACD Momentum Analysis
    double macdMain = scalpMACD_main[0];
    double macdSignal = scalpMACD_signal[0];
    double macdPrev = scalpMACD_main[1];
    
    bool macdMomentumUp = (macdMain > macdSignal) && (macdMain > macdPrev);
    bool macdMomentumDown = (macdMain < macdSignal) && (macdMain < macdPrev);
    
    // 3. RSI Overbought/Oversold Filter
    double currentRSI = scalpRSI_buffer[0];
    double prevRSI = scalpRSI_buffer[1];
    
    bool rsiNotOverbought = currentRSI < RSI_Overbought;
    bool rsiNotOversold = currentRSI > RSI_Oversold;
    bool rsiImproving = false;
    
    // 4. Volume and Volatility Check
    bool volumeOK = CheckVolumeConditions();
    bool volatilityOK = CheckVolatilityConditions();
    
    // BUY Signal Logic
    if(currentTrend == TREND_UP && maCrossUp && macdMomentumUp && 
       rsiNotOversold && volumeOK && volatilityOK)
    {
        // Additional confirmation: RSI improving from oversold
        if(prevRSI <= RSI_Oversold && currentRSI > prevRSI)
            rsiImproving = true;
        
        if(rsiImproving || currentRSI > 40)
        {
            CBotLogger::Debug("Scalping BUY sinyali: MA Cross + MACD + RSI OK");
            return SIGNAL_BUY;
        }
    }
    
    // SELL Signal Logic
    if(currentTrend == TREND_DOWN && maCrossDown && macdMomentumDown && 
       rsiNotOverbought && volumeOK && volatilityOK)
    {
        // Additional confirmation: RSI improving from overbought
        if(prevRSI >= RSI_Overbought && currentRSI < prevRSI)
            rsiImproving = true;
        
        if(rsiImproving || currentRSI < 60)
        {
            CBotLogger::Debug("Scalping SELL sinyali: MA Cross + MACD + RSI OK");
            return SIGNAL_SELL;
        }
    }
    
    return SIGNAL_NONE;
}

//+------------------------------------------------------------------+
//| 3RR Optimized Trade Execution                                  |
//+------------------------------------------------------------------+
void ExecuteTrade(TRADE_SIGNAL signal)
{
    // Son kontroller
    if(!IsMarketSuitableForTrading())
    {
        CBotLogger::Warning("Market koşulları trade için uygun değil");
        return;
    }
    
    // Günlük trade limiti kontrolü
    if(dailyTradeCount >= MaxDailyTrades)
    {
        CBotLogger::Warning("Günlük maksimum trade sayısına ulaşıldı: " + IntegerToString(MaxDailyTrades));
        return;
    }
    
    double lotSize = CalculateLotSize();
    if(lotSize <= 0)
    {
        CBotLogger::Error("Geçersiz lot büyüklüğü hesaplandı: " + DoubleToString(lotSize, 2));
        return;
    }
    
    double price, sl, tp;
    string comment = "";
    ENUM_ORDER_TYPE orderType;
    
    if(signal == SIGNAL_BUY)
    {
        price = symbol.Ask();
        orderType = ORDER_TYPE_BUY;
        sl = CalculateStopLoss(orderType, price);
        tp = CalculateTakeProfit(orderType, price, sl);
        comment = "ForexBot v2.0 BUY [3RR|" + EnumToString(currentTrend) + "]";
        
        // Kritik validasyonlar
        if(sl >= price)
        {
            CBotLogger::Error("BUY - Stop Loss giriş fiyatından yüksek: SL=" + DoubleToString(sl, symbol.Digits()) + 
                            " Price=" + DoubleToString(price, symbol.Digits()));
            return;
        }
        if(tp <= price)
        {
            CBotLogger::Error("BUY - Take Profit giriş fiyatından düşük: TP=" + DoubleToString(tp, symbol.Digits()) + 
                            " Price=" + DoubleToString(price, symbol.Digits()));
            return;
        }
        
        // 3RR kontrolü
        double slDistance = price - sl;
        double tpDistance = tp - price;
        double actualRR = tpDistance / slDistance;
        
        if(actualRR < 2.0)
        {
            CBotLogger::Warning("BUY - Risk/Reward oranı çok düşük: " + DoubleToString(actualRR, 2) + " - Trade iptal edildi");
            return;
        }
        
        CBotLogger::Info("3RR BUY emri hazırlanıyor:");
        CBotLogger::Info("  Lot: " + DoubleToString(lotSize, 2) + 
                        " | Fiyat: " + DoubleToString(price, symbol.Digits()));
        CBotLogger::Info("  SL: " + DoubleToString(sl, symbol.Digits()) + 
                        " (" + DoubleToString(slDistance/symbol.Point(), 1) + " pips)");
        CBotLogger::Info("  TP: " + DoubleToString(tp, symbol.Digits()) + 
                        " (" + DoubleToString(tpDistance/symbol.Point(), 1) + " pips)");
        CBotLogger::Info("  R:R = 1:" + DoubleToString(actualRR, 2));
        
        if(trade.Buy(lotSize, _Symbol, price, sl, tp, comment))
        {
            ulong ticket = trade.ResultOrder();
            CBotLogger::Info("✓ BUY pozisyonu başarıyla açıldı - Ticket: " + IntegerToString(ticket));
            dailyTradeCount++;
            lastScalpTime = TimeCurrent();
            
            // Detaylı trade istatistikleri
            double riskAmount = slDistance / symbol.Point() * symbol.TickValue() / symbol.TickSize() * lotSize;
            double rewardAmount = tpDistance / symbol.Point() * symbol.TickValue() / symbol.TickSize() * lotSize;
            double riskPercent = riskAmount / account.Balance() * 100.0;
            
            CBotLogger::Info("Trade İstatistikleri:");
            CBotLogger::Info("  Risk: " + DoubleToString(riskAmount, 2) + " " + account.Currency() + 
                           " (%" + DoubleToString(riskPercent, 2) + ")");
            CBotLogger::Info("  Potansiyel Kar: " + DoubleToString(rewardAmount, 2) + " " + account.Currency());
            CBotLogger::Info("  Günlük Trade: " + IntegerToString(dailyTradeCount) + "/" + IntegerToString(MaxDailyTrades));
        }
        else
        {
            CBotLogger::Error("✗ BUY emri başarısız!");
            CBotLogger::Error("  Hata Kodu: " + IntegerToString(trade.ResultRetcode()));
            CBotLogger::Error("  Açıklama: " + trade.ResultRetcodeDescription());
            CBotLogger::Error("  Ask: " + DoubleToString(symbol.Ask(), symbol.Digits()) + 
                            " | Bid: " + DoubleToString(symbol.Bid(), symbol.Digits()));
        }
    }
    else if(signal == SIGNAL_SELL)
    {
        price = symbol.Bid();
        orderType = ORDER_TYPE_SELL;
        sl = CalculateStopLoss(orderType, price);
        tp = CalculateTakeProfit(orderType, price, sl);
        comment = "ForexBot v2.0 SELL [3RR|" + EnumToString(currentTrend) + "]";
        
        // Kritik validasyonlar
        if(sl <= price)
        {
            CBotLogger::Error("SELL - Stop Loss giriş fiyatından düşük: SL=" + DoubleToString(sl, symbol.Digits()) + 
                            " Price=" + DoubleToString(price, symbol.Digits()));
            return;
        }
        if(tp >= price)
        {
            CBotLogger::Error("SELL - Take Profit giriş fiyatından yüksek: TP=" + DoubleToString(tp, symbol.Digits()) + 
                            " Price=" + DoubleToString(price, symbol.Digits()));
            return;
        }
        
        // 3RR kontrolü
        double slDistance = sl - price;
        double tpDistance = price - tp;
        double actualRR = tpDistance / slDistance;
        
        if(actualRR < 2.0)
        {
            CBotLogger::Warning("SELL - Risk/Reward oranı çok düşük: " + DoubleToString(actualRR, 2) + " - Trade iptal edildi");
            return;
        }
        
        CBotLogger::Info("3RR SELL emri hazırlanıyor:");
        CBotLogger::Info("  Lot: " + DoubleToString(lotSize, 2) + 
                        " | Fiyat: " + DoubleToString(price, symbol.Digits()));
        CBotLogger::Info("  SL: " + DoubleToString(sl, symbol.Digits()) + 
                        " (" + DoubleToString(slDistance/symbol.Point(), 1) + " pips)");
        CBotLogger::Info("  TP: " + DoubleToString(tp, symbol.Digits()) + 
                        " (" + DoubleToString(tpDistance/symbol.Point(), 1) + " pips)");
        CBotLogger::Info("  R:R = 1:" + DoubleToString(actualRR, 2));
        
        if(trade.Sell(lotSize, _Symbol, price, sl, tp, comment))
        {
            ulong ticket = trade.ResultOrder();
            CBotLogger::Info("✓ SELL pozisyonu başarıyla açıldı - Ticket: " + IntegerToString(ticket));
            dailyTradeCount++;
            lastScalpTime = TimeCurrent();
            
            // Detaylı trade istatistikleri
            double riskAmount = slDistance / symbol.Point() * symbol.TickValue() / symbol.TickSize() * lotSize;
            double rewardAmount = tpDistance / symbol.Point() * symbol.TickValue() / symbol.TickSize() * lotSize;
            double riskPercent = riskAmount / account.Balance() * 100.0;
            
            CBotLogger::Info("Trade İstatistikleri:");
            CBotLogger::Info("  Risk: " + DoubleToString(riskAmount, 2) + " " + account.Currency() + 
                           " (%" + DoubleToString(riskPercent, 2) + ")");
            CBotLogger::Info("  Potansiyel Kar: " + DoubleToString(rewardAmount, 2) + " " + account.Currency());
            CBotLogger::Info("  Günlük Trade: " + IntegerToString(dailyTradeCount) + "/" + IntegerToString(MaxDailyTrades));
        }
        else
        {
            CBotLogger::Error("✗ SELL emri başarısız!");
            CBotLogger::Error("  Hata Kodu: " + IntegerToString(trade.ResultRetcode()));
            CBotLogger::Error("  Açıklama: " + trade.ResultRetcodeDescription());
            CBotLogger::Error("  Ask: " + DoubleToString(symbol.Ask(), symbol.Digits()) + 
                            " | Bid: " + DoubleToString(symbol.Bid(), symbol.Digits()));
        }
    }
    else
    {
        CBotLogger::Error("Geçersiz trade sinyali: " + EnumToString(signal));
    }
}

//+------------------------------------------------------------------+
//| Gelişmiş Risk Yönetimi - 3RR Optimized Lot Hesaplama          |
//+------------------------------------------------------------------+
double CalculateLotSize()
{
    double accountBalance = account.Balance();
    double accountEquity = account.Equity();
    double baseRiskAmount = accountBalance * RiskPercent / 100.0;
    
    // Equity kontrolü - drawdown'a göre risk ayarlaması
    double drawdownPercent = (accountBalance - accountEquity) / accountBalance * 100.0;
    double riskMultiplier = 1.0;
    
    if(drawdownPercent > 30.0)
    {
        riskMultiplier = 0.25; // %75 risk azaltma
        CBotLogger::Warning("Kritik drawdown - risk %75 azaltıldı: " + DoubleToString(drawdownPercent, 2) + "%");
    }
    else if(drawdownPercent > 20.0)
    {
        riskMultiplier = 0.5; // %50 risk azaltma
        CBotLogger::Warning("Yüksek drawdown - risk %50 azaltıldı: " + DoubleToString(drawdownPercent, 2) + "%");
    }
    else if(drawdownPercent > 10.0)
    {
        riskMultiplier = 0.75; // %25 risk azaltma
        CBotLogger::Info("Orta drawdown - risk %25 azaltıldı: " + DoubleToString(drawdownPercent, 2) + "%");
    }
    
    double adjustedRiskAmount = baseRiskAmount * riskMultiplier;
    
    // ATR bazlı dinamik stop loss hesaplama
    double atr = GetATR();
    if(atr <= 0) atr = symbol.Point() * 10; // Fallback: 10 pips
    
    // Trend durumuna göre SL mesafesi ayarla
    double slMultiplier = 1.5; // Varsayılan
    if(currentTrend == TREND_UP || currentTrend == TREND_DOWN)
        slMultiplier = 2.0; // Trend varsa daha geniş SL
    else
        slMultiplier = 1.2; // Trend yoksa daha dar SL
    
    double slDistance = atr * slMultiplier;
    
    // Minimum SL mesafesi kontrolü (spread + buffer)
    double minSLDistance = (symbol.Spread() + 5) * symbol.Point();
    if(slDistance < minSLDistance)
        slDistance = minSLDistance;
    
    // 3RR için TP mesafesi
    double tpDistance = slDistance * RiskRewardRatio;
    
    // Lot hesaplama - risk miktarına göre
    double tickValue = symbol.TickValue();
    double tickSize = symbol.TickSize();
    double lotSize = 0;
    
    if(slDistance > 0 && tickValue > 0 && tickSize > 0)
    {
        double slInTicks = slDistance / tickSize;
        double riskPerLot = slInTicks * tickValue;
        
        if(riskPerLot > 0)
            lotSize = adjustedRiskAmount / riskPerLot;
    }
    
    // Fallback hesaplama
    if(lotSize <= 0)
        lotSize = adjustedRiskAmount / (slDistance * 100000); // Forex için yaklaşık hesaplama
    
    // Lot büyüklüğü normalizasyonu
    double lotStep = symbol.LotsStep();
    if(lotStep > 0)
        lotSize = NormalizeDouble(lotSize / lotStep, 0) * lotStep;
    
    // Min/Max kontrolleri
    if(lotSize < MinLotSize) lotSize = MinLotSize;
    if(lotSize > MaxLotSize) lotSize = MaxLotSize;
    
    // Broker limitleri
    double minLot = symbol.LotsMin();
    double maxLot = symbol.LotsMax();
    if(lotSize < minLot) lotSize = minLot;
    if(lotSize > maxLot) lotSize = maxLot;
    
    // Risk kontrolü - maksimum %5 hesap riski
    double maxRiskAmount = accountBalance * 0.05;
    double calculatedRisk = lotSize * slDistance / symbol.Point() * symbol.TickValue() / symbol.TickSize();
    if(calculatedRisk > maxRiskAmount)
    {
        lotSize = maxRiskAmount / (slDistance / symbol.Point() * symbol.TickValue() / symbol.TickSize());
        lotSize = NormalizeDouble(lotSize / lotStep, 0) * lotStep;
        CBotLogger::Warning("Lot büyüklüğü maksimum risk nedeniyle azaltıldı");
    }
    
    CBotLogger::Debug("3RR Optimized Lot: " + DoubleToString(lotSize, 2) + 
                     " | Risk: " + DoubleToString(adjustedRiskAmount, 2) + " " + account.Currency() +
                     " | SL: " + DoubleToString(slDistance/symbol.Point(), 1) + " pips" +
                     " | TP: " + DoubleToString(tpDistance/symbol.Point(), 1) + " pips");
    
    return lotSize;
}

//+------------------------------------------------------------------+
//| 3RR Optimized Stop Loss Hesaplama                              |
//+------------------------------------------------------------------+
double CalculateStopLoss(ENUM_ORDER_TYPE orderType, double entryPrice)
{
    double atr = GetATR();
    if(atr <= 0) atr = symbol.Point() * 10; // Fallback: 10 pips
    
    // Trend durumuna göre SL multiplier
    double slMultiplier = 1.5; // Varsayılan
    if(currentTrend == TREND_UP || currentTrend == TREND_DOWN)
        slMultiplier = 2.0; // Güçlü trend varsa daha geniş SL
    else
        slMultiplier = 1.2; // Trend yoksa daha dar SL
    
    double slDistance = atr * slMultiplier;
    
    // Minimum SL mesafesi (spread + buffer)
    double minSLDistance = (symbol.Spread() + 5) * symbol.Point();
    if(slDistance < minSLDistance)
        slDistance = minSLDistance;
    
    // Maksimum SL mesafesi (risk kontrolü için)
    double maxSLDistance = atr * 3.0; // ATR'nin 3 katından fazla olmasın
    if(slDistance > maxSLDistance)
        slDistance = maxSLDistance;
    
    // Support/Resistance seviyelerini kontrol et
    double srLevel = GetNearestSupportResistance(entryPrice, orderType);
    if(srLevel > 0)
    {
        double srDistance = 0;
        if(orderType == ORDER_TYPE_BUY)
            srDistance = entryPrice - srLevel;
        else
            srDistance = srLevel - entryPrice;
        
        // S/R seviyesi uygunsa kullan
        if(srDistance >= minSLDistance && srDistance <= maxSLDistance)
        {
            slDistance = srDistance + (3 * symbol.Point()); // 3 pip buffer
            CBotLogger::Debug("SL Support/Resistance seviyesine ayarlandı");
        }
    }
    
    // Volatilite kontrolü - düşük volatilitede SL'yi daralt
    double currentVolatility = atr / symbol.Point();
    if(currentVolatility < 10) // 10 pipten az volatilite
    {
        slDistance *= 0.8; // %20 daralt
        CBotLogger::Debug("Düşük volatilite - SL daraltıldı");
    }
    
    double stopLoss = 0;
    if(orderType == ORDER_TYPE_BUY)
        stopLoss = NormalizeDouble(entryPrice - slDistance, symbol.Digits());
    else
        stopLoss = NormalizeDouble(entryPrice + slDistance, symbol.Digits());
    
    // Final validasyon
    if(orderType == ORDER_TYPE_BUY && stopLoss >= entryPrice)
        stopLoss = NormalizeDouble(entryPrice - minSLDistance, symbol.Digits());
    else if(orderType == ORDER_TYPE_SELL && stopLoss <= entryPrice)
        stopLoss = NormalizeDouble(entryPrice + minSLDistance, symbol.Digits());
    
    CBotLogger::Debug("3RR Optimized SL: " + DoubleToString(stopLoss, symbol.Digits()) + 
                     " (Mesafe: " + DoubleToString(slDistance / symbol.Point(), 1) + " pips)" +
                     " (ATR: " + DoubleToString(atr / symbol.Point(), 1) + " pips)");
    
    return stopLoss;
}

//+------------------------------------------------------------------+
//| 3RR Optimized Take Profit Hesaplama                            |
//+------------------------------------------------------------------+
double CalculateTakeProfit(ENUM_ORDER_TYPE orderType, double entryPrice, double stopLoss)
{
    double slDistance = MathAbs(entryPrice - stopLoss);
    double targetTPDistance = slDistance * RiskRewardRatio; // 3RR için 3x SL mesafesi
    
    // İlk hedef TP seviyesi
    double initialTP = 0;
    if(orderType == ORDER_TYPE_BUY)
        initialTP = entryPrice + targetTPDistance;
    else
        initialTP = entryPrice - targetTPDistance;
    
    // Support/Resistance seviyelerini kontrol et
    double srLevel = GetNearestSupportResistance(initialTP, orderType);
    double finalTPDistance = targetTPDistance;
    
    if(srLevel > 0)
    {
        double srDistance = 0;
        if(orderType == ORDER_TYPE_BUY && srLevel > entryPrice)
        {
            srDistance = srLevel - entryPrice;
            // S/R seviyesi hedef TP'den önce geliyorsa ve minimum RR'yi koruyorsa
            if(srDistance < targetTPDistance && srDistance >= slDistance * 2.0) // En az 2:1 RR koru
            {
                finalTPDistance = srDistance - (3 * symbol.Point()); // 3 pip buffer
                CBotLogger::Debug("TP Resistance seviyesine ayarlandı (RR korundu)");
            }
        }
        else if(orderType == ORDER_TYPE_SELL && srLevel < entryPrice)
        {
            srDistance = entryPrice - srLevel;
            if(srDistance < targetTPDistance && srDistance >= slDistance * 2.0)
            {
                finalTPDistance = srDistance - (3 * symbol.Point());
                CBotLogger::Debug("TP Support seviyesine ayarlandı (RR korundu)");
            }
        }
    }
    
    // ATR bazlı maksimum TP kontrolü (çok uzak hedeflerden kaçın)
    double atr = GetATR();
    if(atr > 0)
    {
        double maxTPDistance = atr * 8.0; // ATR'nin 8 katından fazla olmasın
        if(finalTPDistance > maxTPDistance)
        {
            finalTPDistance = maxTPDistance;
            CBotLogger::Debug("TP ATR limiti nedeniyle ayarlandı");
        }
    }
    
    // Trend gücüne göre TP ayarlaması
    if(currentTrend == TREND_UP || currentTrend == TREND_DOWN)
    {
        // Güçlü trend varsa TP'yi biraz genişlet
        finalTPDistance *= 1.1; // %10 artır
        CBotLogger::Debug("Güçlü trend - TP genişletildi");
    }
    
    // Final TP hesaplama
    double takeProfit = 0;
    if(orderType == ORDER_TYPE_BUY)
        takeProfit = NormalizeDouble(entryPrice + finalTPDistance, symbol.Digits());
    else
        takeProfit = NormalizeDouble(entryPrice - finalTPDistance, symbol.Digits());
    
    // Final validasyon
    if(orderType == ORDER_TYPE_BUY && takeProfit <= entryPrice)
        takeProfit = NormalizeDouble(entryPrice + slDistance * 2.0, symbol.Digits()); // En az 2:1
    else if(orderType == ORDER_TYPE_SELL && takeProfit >= entryPrice)
        takeProfit = NormalizeDouble(entryPrice - slDistance * 2.0, symbol.Digits());
    
    // Risk/Reward oranını hesapla ve logla
    double actualTPDistance = MathAbs(takeProfit - entryPrice);
    double finalRR = actualTPDistance / slDistance;
    
    // Minimum RR kontrolü
    if(finalRR < 2.0)
    {
        CBotLogger::Warning("RR çok düşük (" + DoubleToString(finalRR, 2) + "), trade riskli olabilir");
    }
    
    CBotLogger::Debug("3RR Optimized TP: " + DoubleToString(takeProfit, symbol.Digits()) + 
                     " (Mesafe: " + DoubleToString(actualTPDistance / symbol.Point(), 1) + " pips)" +
                     " (R:R = 1:" + DoubleToString(finalRR, 2) + ")");
    
    return takeProfit;
}

//+------------------------------------------------------------------+
//| ATR Hesaplama                                                    |
//+------------------------------------------------------------------+
double GetATR()
{
    if(ArraySize(atr_buffer) < 1)
        return 0.0001; // Fallback değer
    
    return atr_buffer[0];
}

//+------------------------------------------------------------------+
//| Basit Support/Resistance Tespiti                                |
//+------------------------------------------------------------------+
double GetNearestSupportResistance(double price, ENUM_ORDER_TYPE orderType)
{
    // Basit implementasyon - son 20 bar'ın high/low seviyelerini kontrol et
    double levels[];
    ArrayResize(levels, 0);
    
    for(int i = 1; i <= 20; i++)
    {
        double high = iHigh(_Symbol, ScalpTimeframe, i);
        double low = iLow(_Symbol, ScalpTimeframe, i);
        
        // Seviye yakınlığını kontrol et
        if(orderType == ORDER_TYPE_BUY && high > price && high < price + 50 * symbol.Point())
        {
            ArrayResize(levels, ArraySize(levels) + 1);
            levels[ArraySize(levels) - 1] = high;
        }
        else if(orderType == ORDER_TYPE_SELL && low < price && low > price - 50 * symbol.Point())
        {
            ArrayResize(levels, ArraySize(levels) + 1);
            levels[ArraySize(levels) - 1] = low;
        }
    }
    
    if(ArraySize(levels) == 0)
        return 0;
    
    // En yakın seviyeyi bul
    double nearestLevel = levels[0];
    double minDistance = MathAbs(price - levels[0]);
    
    for(int i = 1; i < ArraySize(levels); i++)
    {
        double distance = MathAbs(price - levels[i]);
        if(distance < minDistance)
        {
            minDistance = distance;
            nearestLevel = levels[i];
        }
    }
    
    return nearestLevel;
}

//+------------------------------------------------------------------+
//| Gelişmiş Kullanıcı Onay Sistemi - Başlatma                    |
//+------------------------------------------------------------------+
void InitiateUserConfirmation(TRADE_SIGNAL signal)
{
    awaitingUserConfirmation = true;
    pendingSignal = signal;
    confirmationStartTime = TimeCurrent();
    
    // Detaylı trade bilgilerini hazırla
    string message = PrepareTradeConfirmationMessage(signal);
    
    // Asenkron onay başlat (MessageBox ana thread'i bloklar, bu yüzden dikkatli kullanılmalı)
    bool confirmed = RequestUserConsent(message, signal);
    
    if(confirmed)
    {
        CBotLogger::Info("Kullanıcı trade'i onayladı: " + EnumToString(signal));
        ExecuteTrade(signal);
    }
    else
    {
        CBotLogger::Info("Kullanıcı trade'i reddetti: " + EnumToString(signal));
    }
    
    // Onay sürecini sıfırla
    awaitingUserConfirmation = false;
    pendingSignal = SIGNAL_NONE;
}

//+------------------------------------------------------------------+
//| Detaylı Trade Onay Mesajı Hazırlama                           |
//+------------------------------------------------------------------+
string PrepareTradeConfirmationMessage(TRADE_SIGNAL signal)
{
    string message = "=== FOREX TRADING BOT - TRADE ONAYI ===\n\n";
    
    // Temel bilgiler
    message += "Sinyal: " + EnumToString(signal) + "\n";
    message += "Sembol: " + _Symbol + "\n";
    message += "Trend: " + EnumToString(currentTrend) + "\n";
    message += "Zaman: " + TimeToString(TimeCurrent(), TIME_DATE|TIME_MINUTES) + "\n\n";
    
    if(ShowDetailedTradeInfo)
    {
        // Hesaplanan trade parametreleri
        double currentPrice = (signal == SIGNAL_BUY) ? symbol.Ask() : symbol.Bid();
        double lotSize = CalculateLotSize();
        
        // Geçici SL/TP hesaplama (sadece gösterim için)
        ENUM_ORDER_TYPE orderType = (signal == SIGNAL_BUY) ? ORDER_TYPE_BUY : ORDER_TYPE_SELL;
        double sl = CalculateStopLoss(orderType, currentPrice);
        double tp = CalculateTakeProfit(orderType, currentPrice, sl);
        
        // Risk hesaplamaları
        double slDistance = MathAbs(currentPrice - sl);
        double tpDistance = MathAbs(tp - currentPrice);
        double riskReward = tpDistance / slDistance;
        
        double riskAmount = lotSize * slDistance / symbol.Point() * symbol.TickValue() / symbol.TickSize();
        double rewardAmount = lotSize * tpDistance / symbol.Point() * symbol.TickValue() / symbol.TickSize();
        
        message += "=== TRADE DETAYLARI ===\n";
        message += "Giriş Fiyatı: " + DoubleToString(currentPrice, symbol.Digits()) + "\n";
        message += "Lot Büyüklüğü: " + DoubleToString(lotSize, 2) + "\n";
        message += "Stop Loss: " + DoubleToString(sl, symbol.Digits()) + 
                   " (" + DoubleToString(slDistance/symbol.Point(), 1) + " pips)\n";
        message += "Take Profit: " + DoubleToString(tp, symbol.Digits()) + 
                   " (" + DoubleToString(tpDistance/symbol.Point(), 1) + " pips)\n";
        message += "Risk/Reward: 1:" + DoubleToString(riskReward, 2) + "\n\n";
        
        message += "=== RISK ANALIZI ===\n";
        message += "Risk Miktarı: " + DoubleToString(riskAmount, 2) + " " + account.Currency() + 
                   " (%" + DoubleToString(riskAmount/account.Balance()*100, 2) + ")\n";
        message += "Potansiyel Kar: " + DoubleToString(rewardAmount, 2) + " " + account.Currency() + "\n";
        
        // ATR ve volatilite bilgisi
        double atr = GetATR();
        message += "ATR: " + DoubleToString(atr/symbol.Point(), 1) + " pips\n";
        message += "Spread: " + DoubleToString(symbol.Spread(), 1) + " points\n\n";
        
        // Günlük trade durumu
        message += "=== GÜNLÜK DURUM ===\n";
        message += "Bugünkü Trade Sayısı: " + IntegerToString(dailyTradeCount) + "/" + IntegerToString(MaxDailyTrades) + "\n";
        message += "Hesap Bakiyesi: " + DoubleToString(account.Balance(), 2) + " " + account.Currency() + "\n";
        message += "Equity: " + DoubleToString(account.Equity(), 2) + " " + account.Currency() + "\n\n";
    }
    
    message += "Bu trade'i açmak istiyor musunuz?\n";
    message += "(Otomatik iptal: " + IntegerToString(ConfirmationTimeoutSec) + " saniye)";
    
    return message;
}

//+------------------------------------------------------------------+
//| Kullanıcı Onayı İste (MessageBox ile)                         |
//+------------------------------------------------------------------+
bool RequestUserConsent(string message, TRADE_SIGNAL signal)
{
    // MessageBox ile onay iste
    int result = MessageBox(message, 
                           "ForexBot v2.0 - Trade Onayı [" + EnumToString(signal) + "]", 
                           MB_YESNO | MB_ICONQUESTION | MB_DEFBUTTON2);
    
    // Sonucu logla
    if(result == IDYES)
    {
        CBotLogger::Info("Kullanıcı onayı alındı - Trade açılacak");
        return true;
    }
    else if(result == IDNO)
    {
        CBotLogger::Info("Kullanıcı trade'i reddetti");
        return false;
    }
    else
    {
        CBotLogger::Warning("MessageBox beklenmeyen sonuç döndü: " + IntegerToString(result));
        return false; // Güvenlik için reddet
    }
}

//+------------------------------------------------------------------+
//| Gelişmiş Yardımcı Fonksiyonlar                                  |
//+------------------------------------------------------------------+
bool UpdateIndicatorData()
{
    int requiredBars = MathMax(TrendConfirmBars + 2, 5);
    
    // H1 Trend Indicators
    if(CopyBuffer(trendMA_handle, 0, 0, requiredBars, trendMA_buffer) < requiredBars) return false;
    if(CopyBuffer(trendMACD_handle, MAIN_LINE, 0, 3, trendMACD_main) < 3) return false;
    if(CopyBuffer(trendMACD_handle, SIGNAL_LINE, 0, 3, trendMACD_signal) < 3) return false;
    if(CopyBuffer(trendRSI_handle, 0, 0, 2, trendRSI_buffer) < 2) return false;
    
    // M5 Scalping Indicators
    if(CopyBuffer(fastMA_handle, 0, 0, 5, fastMA_buffer) < 5) return false;
    if(CopyBuffer(slowMA_handle, 0, 0, 5, slowMA_buffer) < 5) return false;
    if(CopyBuffer(scalpRSI_handle, 0, 0, 3, scalpRSI_buffer) < 3) return false;
    if(CopyBuffer(scalpMACD_handle, MAIN_LINE, 0, 3, scalpMACD_main) < 3) return false;
    if(CopyBuffer(scalpMACD_handle, SIGNAL_LINE, 0, 3, scalpMACD_signal) < 3) return false;
    if(CopyBuffer(atr_handle, 0, 0, 3, atr_buffer) < 3) return false;
    
    return true;
}

bool IsMarketSuitableForTrading()
{
    // Temel market kontrolü
    if(!symbol.IsTradingAllowed())
    {
        CBotLogger::Debug("Market kapalı");
        return false;
    }
    
    // Spread kontrolü
    double spread = symbol.Spread() * symbol.Point();
    if(spread > ScalpingSpreadLimit * symbol.Point())
    {
        CBotLogger::Debug("Spread çok yüksek: " + DoubleToString(spread / symbol.Point(), 1));
        return false;
    }
    
    // Likidite kontrolü (basit)
    datetime currentTime = TimeCurrent();
    MqlDateTime timeStruct;
    TimeToStruct(currentTime, timeStruct);
    
    // Major forex session kontrolü
    bool majorSession = false;
    if(timeStruct.hour >= 8 && timeStruct.hour <= 17) // London session
        majorSession = true;
    if(timeStruct.hour >= 13 && timeStruct.hour <= 22) // New York session
        majorSession = true;
    if(timeStruct.hour >= 0 && timeStruct.hour <= 9) // Tokyo session
        majorSession = true;
    
    if(!majorSession)
    {
        CBotLogger::Debug("Major forex session dışında");
        return false;
    }
    
    return true;
}

bool IsScalpingConditionsMet()
{
    // Volume kontrolü
    if(UseVolumeFilter && !CheckVolumeConditions())
        return false;
    
    // Volatilite kontrolü
    if(!CheckVolatilityConditions())
        return false;
    
    // Son scalping işleminden beri geçen süre
    if(TimeCurrent() - lastScalpTime < 60) // 1 dakika minimum
        return false;
    
    return true;
}

bool CheckVolumeConditions()
{
    if(!UseVolumeFilter)
        return true;
    
    long tickVolume = iVolume(_Symbol, ScalpTimeframe, 0);
    return tickVolume >= ScalpingMinVolume;
}

bool CheckVolatilityConditions()
{
    if(ArraySize(atr_buffer) < 1)
        return false;
    
    double currentATR = atr_buffer[0];
    return currentATR >= VolatilityThreshold;
}

TREND_DIRECTION GetHigherTimeframeTrend()
{
    ENUM_TIMEFRAMES higherTF = PERIOD_H4;
    if(TrendTimeframe == PERIOD_H4) higherTF = PERIOD_D1;
    if(TrendTimeframe == PERIOD_D1) higherTF = PERIOD_W1;
    
    int higherMA_handle = iMA(_Symbol, higherTF, TrendMA_Period, 0, MODE_SMA, PRICE_CLOSE);
    if(higherMA_handle == INVALID_HANDLE)
        return TREND_NONE;
    
    double higherMA_buffer[3];
    ArraySetAsSeries(higherMA_buffer, true);
    
    if(CopyBuffer(higherMA_handle, 0, 0, 3, higherMA_buffer) < 3)
    {
        IndicatorRelease(higherMA_handle);
        return TREND_NONE;
    }
    
    double currentPrice = symbol.Bid();
    TREND_DIRECTION result = TREND_NONE;
    
    if(currentPrice > higherMA_buffer[0] && higherMA_buffer[0] > higherMA_buffer[1])
        result = TREND_UP;
    else if(currentPrice < higherMA_buffer[0] && higherMA_buffer[0] < higherMA_buffer[1])
        result = TREND_DOWN;
    
    IndicatorRelease(higherMA_handle);
    return result;
}

bool HasOpenPosition()
{
    return position.SelectByMagic(_Symbol, MagicNumber);
}

void ManageOpenPosition()
{
    if(!position.SelectByMagic(_Symbol, MagicNumber))
        return;
    
    double currentPrice = (position.PositionType() == POSITION_TYPE_BUY) ? symbol.Bid() : symbol.Ask();
    double openPrice = position.PriceOpen();
    double currentSL = position.StopLoss();
    double currentTP = position.TakeProfit();
    
    // Trailing Stop Logic
    if(UseTrailingStop && currentSL > 0)
    {
        double newSL = 0;
        bool updateSL = false;
        
        if(position.PositionType() == POSITION_TYPE_BUY)
        {
            newSL = currentPrice - TrailingStopDistance * symbol.Point();
            if(newSL > currentSL && newSL < currentPrice)
                updateSL = true;
        }
        else
        {
            newSL = currentPrice + TrailingStopDistance * symbol.Point();
            if(newSL < currentSL && newSL > currentPrice)
                updateSL = true;
        }
        
        if(updateSL)
        {
            if(trade.PositionModify(position.Ticket(), newSL, currentTP))
            {
                CBotLogger::Info("Trailing stop güncellendi: " + DoubleToString(newSL, symbol.Digits()));
            }
        }
    }
    
    // Breakeven Logic
    double profit = position.Profit();
    double profitPoints = 0;
    
    if(position.PositionType() == POSITION_TYPE_BUY)
        profitPoints = (currentPrice - openPrice) / symbol.Point();
    else
        profitPoints = (openPrice - currentPrice) / symbol.Point();
    
    // Breakeven'e al (20 pips kar varsa)
    if(profitPoints >= 20 && currentSL != openPrice)
    {
        if(trade.PositionModify(position.Ticket(), openPrice, currentTP))
        {
            CBotLogger::Info("Pozisyon breakeven'e alındı");
        }
    }
}

void ResetDailyTradeCount()
{
    datetime currentDate = TimeCurrent();
    if(TimeToStruct(currentDate).day != TimeToStruct(lastTradeDate).day)
    {
        dailyTradeCount = 0;
        lastTradeDate = currentDate;
        CBotLogger::Info("Yeni gün - trade sayacı sıfırlandı");
    }
}
