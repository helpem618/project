//+------------------------------------------------------------------+
//|                          Triple Indicator Strategy - USDJPY.mq5 |
//|                                  Bollinger + Stochastic + MACD   |
//|                                      Optimized for USDJPY        |
//+------------------------------------------------------------------+
#property copyright "Trading Bot"
#property link      ""
#property version   "1.03"
#property strict

// Input parametreleri - USDJPY için optimize edilmiş
input double   LotSize = 0.01;              // İşlem büyüklüğü
input double   RiskRewardRatio = 2.0;       // Risk/Getiri oranı
input int      MaxCandlesForSignal = 15;    // Sinyal için maksimum mum sayısı
input int      MagicNumber = 234000;        // Magic number
input string   TradeComment = "USDJPY_Bot"; // İşlem yorumu
input bool     EnableDebugLogs = true;      // Debug logları göster

// Bollinger Bands parametreleri
input int      BB_Period = 20;              // Bollinger periyodu
input double   BB_Deviation = 2.0;          // Bollinger standart sapma

// Stochastic parametreleri - USDJPY için ayarlandı
input int      Stoch_K_Period = 14;         // Stochastic K periyodu
input int      Stoch_D_Period = 3;          // Stochastic D periyodu
input int      Stoch_Slowing = 3;           // Stochastic slowing

// MACD parametreleri - Standart ayarlar
input int      MACD_Fast = 12;              // MACD hızlı EMA
input int      MACD_Slow = 26;              // MACD yavaş EMA
input int      MACD_Signal = 9;             // MACD sinyal SMA

// Spread filtresi (USDJPY için)
input double   MaxSpreadPips = 2.0;         // Maksimum spread (pip)

// Gösterge handle'ları
int handleBB, handleStoch, handleMACD;

// Sinyal takip değişkenleri
datetime lastStochCrossTime = 0;
datetime lastMACDCrossTime = 0;
int lastStochCrossType = 0;
int lastMACDCrossType = 0;

// İstatistikler
int totalStochCrosses = 0;
int totalMACDCrosses = 0;
int totalSignals = 0;
int totalTrades = 0;
int rejectedBySpread = 0;

//+------------------------------------------------------------------+
//| Expert initialization function                                   |
//+------------------------------------------------------------------+
int OnInit()
{
   // USDJPY kontrolü
   if(_Symbol != "USDJPY" && _Symbol != "USDJPYm")
   {
      Print("⚠️ UYARI: Bu EA USDJPY için optimize edilmiştir!");
      Print("   Mevcut sembol: ", _Symbol);
   }
   
   // Göstergeleri başlat
   handleBB = iBands(_Symbol, _Period, BB_Period, 0, BB_Deviation, PRICE_CLOSE);
   handleStoch = iStochastic(_Symbol, _Period, Stoch_K_Period, Stoch_D_Period, Stoch_Slowing, MODE_SMA, STO_LOWHIGH);
   handleMACD = iMACD(_Symbol, _Period, MACD_Fast, MACD_Slow, MACD_Signal, PRICE_CLOSE);
   
   if(handleBB == INVALID_HANDLE || handleStoch == INVALID_HANDLE || handleMACD == INVALID_HANDLE)
   {
      Print("❌ Göstergeler başlatılamadı!");
      return(INIT_FAILED);
   }
   
   Print("╔════════════════════════════════════════╗");
   Print("║    USDJPY BOT BAŞLATILDI               ║");
   Print("╠════════════════════════════════════════╣");
   Print("║ Sembol: ", _Symbol);
   Print("║ Zaman dilimi: ", EnumToString(_Period));
   Print("║ Lot: ", LotSize);
   Print("║ Max spread: ", MaxSpreadPips, " pip");
   Print("║ Max mum farkı: ", MaxCandlesForSignal);
   Print("╚════════════════════════════════════════╝");
   
   return(INIT_SUCCEEDED);
}

//+------------------------------------------------------------------+
//| Expert deinitialization function                                 |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
   IndicatorRelease(handleBB);
   IndicatorRelease(handleStoch);
   IndicatorRelease(handleMACD);
   
   Print("╔════════════════════════════════════════╗");
   Print("║      USDJPY BOT İSTATİSTİKLERİ         ║");
   Print("╠════════════════════════════════════════╣");
   Print("║ Stochastic kesişim: ", totalStochCrosses);
   Print("║ MACD kesişim: ", totalMACDCrosses);
   Print("║ Toplam sinyal: ", totalSignals);
   Print("║ Açılan işlem: ", totalTrades);
   Print("║ Spread reddi: ", rejectedBySpread);
   Print("╚════════════════════════════════════════╝");
}

//+------------------------------------------------------------------+
//| Expert tick function                                             |
//+------------------------------------------------------------------+
void OnTick()
{
   static datetime lastBarTime = 0;
   datetime currentBarTime = iTime(_Symbol, _Period, 0);
   
   if(currentBarTime == lastBarTime)
      return;
   
   lastBarTime = currentBarTime;
   
   // Yeterli bar kontrolü
   int barsTotal = Bars(_Symbol, _Period);
   if(barsTotal < 100)
   {
      if(EnableDebugLogs)
         Print("⏳ Yeterli veri yok: ", barsTotal, "/100");
      return;
   }
   
   // Gösterge hazırlığı
   if(BarsCalculated(handleBB) < 100 ||
      BarsCalculated(handleStoch) < 100 ||
      BarsCalculated(handleMACD) < 100)
   {
      if(EnableDebugLogs)
         Print("⏳ Göstergeler hazırlanıyor...");
      return;
   }
   
   // Spread kontrolü
   if(!CheckSpread())
   {
      rejectedBySpread++;
      if(EnableDebugLogs)
         Print("⚠️ Spread çok yüksek, işlem atlandı");
      return;
   }
   
   // Açık pozisyon kontrolü
   if(PositionSelect(_Symbol))
      return;
   
   CheckAndTrade();
}

//+------------------------------------------------------------------+
//| Spread kontrolü (USDJPY için)                                    |
//+------------------------------------------------------------------+
bool CheckSpread()
{
   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   double point = SymbolInfoDouble(_Symbol, SYMBOL_POINT);
   
   double spreadPips = (ask - bid) / point / 10; // USDJPY için pip hesabı
   
   if(spreadPips > MaxSpreadPips)
   {
      if(EnableDebugLogs)
         Print("Spread: ", DoubleToString(spreadPips, 1), " pip > ", MaxSpreadPips);
      return false;
   }
   
   return true;
}

//+------------------------------------------------------------------+
//| Göstergeleri kontrol et ve işlem aç                              |
//+------------------------------------------------------------------+
void CheckAndTrade()
{
   double bb_upper[], bb_lower[], bb_middle[];
   double stoch_k[], stoch_d[];
   double macd_main[], macd_signal[];
   double close[];
   
   ArraySetAsSeries(bb_upper, true);
   ArraySetAsSeries(bb_lower, true);
   ArraySetAsSeries(bb_middle, true);
   ArraySetAsSeries(stoch_k, true);
   ArraySetAsSeries(stoch_d, true);
   ArraySetAsSeries(macd_main, true);
   ArraySetAsSeries(macd_signal, true);
   ArraySetAsSeries(close, true);
   
   if(CopyBuffer(handleBB, 1, 0, 3, bb_upper) <= 0 ||
      CopyBuffer(handleBB, 2, 0, 3, bb_lower) <= 0 ||
      CopyBuffer(handleBB, 0, 0, 3, bb_middle) <= 0 ||
      CopyBuffer(handleStoch, 0, 0, 3, stoch_k) <= 0 ||
      CopyBuffer(handleStoch, 1, 0, 3, stoch_d) <= 0 ||
      CopyBuffer(handleMACD, 0, 0, 3, macd_main) <= 0 ||
      CopyBuffer(handleMACD, 1, 0, 3, macd_signal) <= 0 ||
      CopyClose(_Symbol, _Period, 0, 3, close) <= 0)
   {
      return;
   }
   
   int stochCross = CheckCrossover(stoch_k[2], stoch_d[2], stoch_k[1], stoch_d[1]);
   int macdCross = CheckCrossover(macd_main[2], macd_signal[2], macd_main[1], macd_signal[1]);
   
   if(stochCross != 0)
   {
      lastStochCrossTime = iTime(_Symbol, _Period, 1);
      lastStochCrossType = stochCross;
      totalStochCrosses++;
      
      if(EnableDebugLogs)
      {
         Print("═══════════════════════════════════════");
         Print("📊 STOCHASTIC KESİŞİM #", totalStochCrosses);
         Print("Yön: ", (stochCross > 0 ? "🟢 YUKARI" : "🔴 AŞAĞI"));
         Print("K: ", DoubleToString(stoch_k[1], 2));
         Print("D: ", DoubleToString(stoch_d[1], 2));
         Print("═══════════════════════════════════════");
      }
   }
   
   if(macdCross != 0)
   {
      lastMACDCrossTime = iTime(_Symbol, _Period, 1);
      lastMACDCrossType = macdCross;
      totalMACDCrosses++;
      
      if(EnableDebugLogs)
      {
         Print("═══════════════════════════════════════");
         Print("📊 MACD KESİŞİM #", totalMACDCrosses);
         Print("Yön: ", (macdCross > 0 ? "🟢 YUKARI" : "🔴 AŞAĞI"));
         Print("Main: ", DoubleToString(macd_main[1], 5));
         Print("Signal: ", DoubleToString(macd_signal[1], 5));
         Print("═══════════════════════════════════════");
      }
   }
   
   if(lastStochCrossType == 0 || lastMACDCrossType == 0)
      return;
   
   if(lastStochCrossType != lastMACDCrossType)
      return;
   
   int candlesDiff = CandlesBetween(lastStochCrossTime, lastMACDCrossTime);
   if(candlesDiff > MaxCandlesForSignal)
   {
      if(EnableDebugLogs)
         Print("⚠️ Mum farkı çok fazla: ", candlesDiff);
      return;
   }
   
   totalSignals++;
   string signalType = (lastStochCrossType > 0) ? "LONG" : "SHORT";
   
   Print("╔════════════════════════════════════════╗");
   Print("║      ✅ ", signalType, " SİNYALİ #", totalSignals, "        ║");
   Print("╠════════════════════════════════════════╣");
   Print("║ Mum farkı: ", candlesDiff);
   Print("║ Fiyat: ", DoubleToString(close[1], 3));
   Print("╚════════════════════════════════════════╝");
   
   if(signalType == "LONG")
      OpenPosition(ORDER_TYPE_BUY, bb_lower[1], close[1]);
   else
      OpenPosition(ORDER_TYPE_SELL, bb_upper[1], close[1]);
   
   lastStochCrossType = 0;
   lastMACDCrossType = 0;
}

//+------------------------------------------------------------------+
//| Kesişim kontrolü                                                 |
//+------------------------------------------------------------------+
int CheckCrossover(double prevLine1, double prevLine2, double currLine1, double currLine2)
{
   double prevDiff = prevLine1 - prevLine2;
   double currDiff = currLine1 - currLine2;
   
   if(prevDiff < 0 && currDiff > 0)
      return 1;
   
   if(prevDiff > 0 && currDiff < 0)
      return -1;
   
   return 0;
}

//+------------------------------------------------------------------+
//| İki zaman arasındaki mum sayısı                                  |
//+------------------------------------------------------------------+
int CandlesBetween(datetime time1, datetime time2)
{
   datetime times[];
   ArraySetAsSeries(times, true);
   
   int copied = CopyTime(_Symbol, _Period, 0, 50, times);
   if(copied <= 0)
      return 999;
   
   int index1 = -1, index2 = -1;
   
   for(int i = 0; i < copied; i++)
   {
      if(times[i] == time1) index1 = i;
      if(times[i] == time2) index2 = i;
      
      if(index1 >= 0 && index2 >= 0)
         break;
   }
   
   if(index1 < 0 || index2 < 0)
      return 999;
   
   return MathAbs(index1 - index2);
}

//+------------------------------------------------------------------+
//| Fill policy seçimi                                               |
//+------------------------------------------------------------------+
ENUM_ORDER_TYPE_FILLING GetOrderFilling(string symbol)
{
   uint filling = (uint)SymbolInfoInteger(symbol, SYMBOL_FILLING_MODE);
   
   if((filling & SYMBOL_FILLING_FOK) == SYMBOL_FILLING_FOK)
      return ORDER_FILLING_FOK;
   else if((filling & SYMBOL_FILLING_IOC) == SYMBOL_FILLING_IOC)
      return ORDER_FILLING_IOC;
   
   return ORDER_FILLING_RETURN;
}

//+------------------------------------------------------------------+
//| Pozisyon aç                                                       |
//+------------------------------------------------------------------+
void OpenPosition(ENUM_ORDER_TYPE orderType, double slPrice, double currentPrice)
{
   double point = SymbolInfoDouble(_Symbol, SYMBOL_POINT);
   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   int digits = (int)SymbolInfoInteger(_Symbol, SYMBOL_DIGITS);
   
   double entryPrice = (orderType == ORDER_TYPE_BUY) ? ask : bid;
   
   double sl = NormalizeDouble(slPrice, digits);
   double risk = MathAbs(entryPrice - sl);
   
   // USDJPY için minimum risk (50 pip = 0.50)
   if(risk < 0.50)
   {
      Print("⚠️ Risk çok düşük: ", DoubleToString(risk, 3));
      return;
   }
   
   double tp = 0;
   if(orderType == ORDER_TYPE_BUY)
      tp = NormalizeDouble(entryPrice + (risk * RiskRewardRatio), digits);
   else
      tp = NormalizeDouble(entryPrice - (risk * RiskRewardRatio), digits);
   
   MqlTradeRequest request = {};
   MqlTradeResult result = {};
   
   request.action = TRADE_ACTION_DEAL;
   request.symbol = _Symbol;
   request.volume = LotSize;
   request.type = orderType;
   request.price = entryPrice;
   request.sl = sl;
   request.tp = tp;
   request.deviation = 20;
   request.magic = MagicNumber;
   request.comment = TradeComment;
   request.type_filling = GetOrderFilling(_Symbol);
   
   if(!OrderSend(request, result))
   {
      Print("❌ İşlem BAŞARISIZ! Hata: ", GetLastError());
      return;
   }
   
   if(result.retcode == TRADE_RETCODE_DONE || result.retcode == TRADE_RETCODE_PLACED)
   {
      totalTrades++;
      
      // USDJPY için pip hesabı
      double riskPips = risk / point / 10;
      double tpPips = (risk * RiskRewardRatio) / point / 10;
      
      Print("╔════════════════════════════════════════╗");
      Print("║     ✅ İŞLEM AÇILDI #", totalTrades, "               ║");
      Print("╠════════════════════════════════════════╣");
      Print("║ Tür: ", (orderType == ORDER_TYPE_BUY ? "🟢 LONG" : "🔴 SHORT"));
      Print("║ Giriş: ", entryPrice);
      Print("║ SL: ", sl, " (", DoubleToString(riskPips, 0), " pip)");
      Print("║ TP: ", tp, " (", DoubleToString(tpPips, 0), " pip)");
      Print("║ R:R: 1:", RiskRewardRatio);
      Print("╚════════════════════════════════════════╝");
   }
   else
   {
      Print("❌ Retcode: ", result.retcode, " - ", result.comment);
   }
}

//+------------------------------------------------------------------+
