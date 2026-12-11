//+------------------------------------------------------------------+
//|                                    Triple Indicator Strategy.mq5 |
//|                                  Bollinger + Stochastic + MACD   |
//|                                              V1.02 - Debug Mode  |
//+------------------------------------------------------------------+
#property copyright "Trading Bot"
#property link      ""
#property version   "1.02"
#property strict

// Input parametreleri
input double   LotSize = 0.01;              // İşlem büyüklüğü
input double   RiskRewardRatio = 2.5;       // Risk/Getiri oranı
input int      MaxCandlesForSignal = 10;    // Sinyal için maksimum mum sayısı (5->10 artırıldı)
input int      MagicNumber = 234000;        // Magic number
input string   TradeComment = "TripleBot";  // İşlem yorumu
input bool     EnableDebugLogs = true;      // Debug logları göster

// Bollinger Bands parametreleri
input int      BB_Period = 20;              // Bollinger periyodu
input double   BB_Deviation = 2.0;          // Bollinger standart sapma

// Stochastic parametreleri
input int      Stoch_K_Period = 50;         // Stochastic K periyodu (14'e düşürülebilir)
input int      Stoch_D_Period = 21;         // Stochastic D periyodu (3'e düşürülebilir)
input int      Stoch_Slowing = 8;           // Stochastic slowing (3'e düşürülebilir)

// MACD parametreleri
input int      MACD_Fast = 21;              // MACD hızlı EMA (12 standart)
input int      MACD_Slow = 50;              // MACD yavaş EMA (26 standart)
input int      MACD_Signal = 9;             // MACD sinyal SMA

// Gösterge handle'ları
int handleBB, handleStoch, handleMACD;

// Sinyal takip değişkenleri
datetime lastStochCrossTime = 0;
datetime lastMACDCrossTime = 0;
int lastStochCrossType = 0;  // 1=bullish, -1=bearish, 0=yok
int lastMACDCrossType = 0;   // 1=bullish, -1=bearish, 0=yok

// İstatistikler
int totalStochCrosses = 0;
int totalMACDCrosses = 0;
int totalSignals = 0;
int totalTrades = 0;

//+------------------------------------------------------------------+
//| Expert initialization function                                   |
//+------------------------------------------------------------------+
int OnInit()
{
   // Göstergeleri başlat
   handleBB = iBands(_Symbol, _Period, BB_Period, 0, BB_Deviation, PRICE_CLOSE);
   handleStoch = iStochastic(_Symbol, _Period, Stoch_K_Period, Stoch_D_Period, Stoch_Slowing, MODE_SMA, STO_LOWHIGH);
   handleMACD = iMACD(_Symbol, _Period, MACD_Fast, MACD_Slow, MACD_Signal, PRICE_CLOSE);
   
   // Gösterge handle'larını kontrol et
   if(handleBB == INVALID_HANDLE || handleStoch == INVALID_HANDLE || handleMACD == INVALID_HANDLE)
   {
      Print("❌ Göstergeler başlatılamadı!");
      return(INIT_FAILED);
   }
   
   Print("╔════════════════════════════════════════╗");
   Print("║    BOT BAŞLATILDI - DEBUG MODE         ║");
   Print("╠════════════════════════════════════════╣");
   Print("║ Sembol: ", _Symbol);
   Print("║ Zaman dilimi: ", EnumToString(_Period));
   Print("║ Lot büyüklüğü: ", LotSize);
   Print("║ Max mum farkı: ", MaxCandlesForSignal);
   Print("║ Debug aktif: ", (EnableDebugLogs ? "EVET" : "HAYIR"));
   Print("╚════════════════════════════════════════╝");
   
   return(INIT_SUCCEEDED);
}

//+------------------------------------------------------------------+
//| Expert deinitialization function                                 |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
   // Gösterge handle'larını temizle
   IndicatorRelease(handleBB);
   IndicatorRelease(handleStoch);
   IndicatorRelease(handleMACD);
   
   Print("╔════════════════════════════════════════╗");
   Print("║         BOT İSTATİSTİKLERİ             ║");
   Print("╠════════════════════════════════════════╣");
   Print("║ Stochastic kesişim: ", totalStochCrosses);
   Print("║ MACD kesişim: ", totalMACDCrosses);
   Print("║ Toplam sinyal: ", totalSignals);
   Print("║ Açılan işlem: ", totalTrades);
   Print("╚════════════════════════════════════════╝");
}

//+------------------------------------------------------------------+
//| Expert tick function                                             |
//+------------------------------------------------------------------+
void OnTick()
{
   // Yeni bar kontrolü
   static datetime lastBarTime = 0;
   datetime currentBarTime = iTime(_Symbol, _Period, 0);
   
   if(currentBarTime == lastBarTime)
      return; // Aynı bar, bekle
   
   lastBarTime = currentBarTime;
   
   // Yeterli bar var mı kontrol et
   int barsTotal = Bars(_Symbol, _Period);
   if(barsTotal < 100)
   {
      if(EnableDebugLogs)
         Print("⏳ Yeterli veri yok. Mevcut: ", barsTotal, " / Gerekli: 100");
      return;
   }
   
   // Göstergelerin hazır olduğunu kontrol et
   if(BarsCalculated(handleBB) < 100 ||
      BarsCalculated(handleStoch) < 100 ||
      BarsCalculated(handleMACD) < 100)
   {
      if(EnableDebugLogs)
         Print("⏳ Göstergeler hazırlanıyor...");
      return;
   }
   
   // Zaten açık pozisyon var mı kontrol et
   if(PositionSelect(_Symbol))
   {
      return;
   }
   
   // Gösterge değerlerini al ve sinyali kontrol et
   CheckAndTrade();
}

//+------------------------------------------------------------------+
//| Göstergeleri kontrol et ve işlem aç                              |
//+------------------------------------------------------------------+
void CheckAndTrade()
{
   // Buffer'ları hazırla
   double bb_upper[], bb_lower[], bb_middle[];
   double stoch_k[], stoch_d[];
   double macd_main[], macd_signal[];
   double close[];
   
   // Array'leri time series olarak ayarla
   ArraySetAsSeries(bb_upper, true);
   ArraySetAsSeries(bb_lower, true);
   ArraySetAsSeries(bb_middle, true);
   ArraySetAsSeries(stoch_k, true);
   ArraySetAsSeries(stoch_d, true);
   ArraySetAsSeries(macd_main, true);
   ArraySetAsSeries(macd_signal, true);
   ArraySetAsSeries(close, true);
   
   // Gösterge verilerini kopyala (en az 3 bar)
   int copied = 0;
   
   copied = CopyBuffer(handleBB, 1, 0, 3, bb_upper);
   if(copied <= 0) return;
   
   copied = CopyBuffer(handleBB, 2, 0, 3, bb_lower);
   if(copied <= 0) return;
   
   copied = CopyBuffer(handleBB, 0, 0, 3, bb_middle);
   if(copied <= 0) return;
   
   copied = CopyBuffer(handleStoch, 0, 0, 3, stoch_k);
   if(copied <= 0) return;
   
   copied = CopyBuffer(handleStoch, 1, 0, 3, stoch_d);
   if(copied <= 0) return;
   
   copied = CopyBuffer(handleMACD, 0, 0, 3, macd_main);
   if(copied <= 0) return;
   
   copied = CopyBuffer(handleMACD, 1, 0, 3, macd_signal);
   if(copied <= 0) return;
   
   copied = CopyClose(_Symbol, _Period, 0, 3, close);
   if(copied <= 0) return;
   
   // Kesişim kontrolü (bar 2 = önceki kapalı bar, bar 1 = son kapalı bar)
   int stochCross = CheckCrossover(stoch_k[2], stoch_d[2], stoch_k[1], stoch_d[1]);
   int macdCross = CheckCrossover(macd_main[2], macd_signal[2], macd_main[1], macd_signal[1]);
   
   // Stochastic kesişimi tespit edildi
   if(stochCross != 0)
   {
      lastStochCrossTime = iTime(_Symbol, _Period, 1);
      lastStochCrossType = stochCross;
      totalStochCrosses++;
      
      if(EnableDebugLogs)
      {
         Print("═══════════════════════════════════════");
         Print("📊 STOCHASTIC KESİŞİM #", totalStochCrosses);
         Print("Yön: ", (stochCross > 0 ? "🟢 YUKARI (Bullish)" : "🔴 AŞAĞI (Bearish)"));
         Print("Zaman: ", TimeToString(lastStochCrossTime));
         Print("Stoch K: ", DoubleToString(stoch_k[1], 2));
         Print("Stoch D: ", DoubleToString(stoch_d[1], 2));
         Print("═══════════════════════════════════════");
      }
   }
   
   // MACD kesişimi tespit edildi
   if(macdCross != 0)
   {
      lastMACDCrossTime = iTime(_Symbol, _Period, 1);
      lastMACDCrossType = macdCross;
      totalMACDCrosses++;
      
      if(EnableDebugLogs)
      {
         Print("═══════════════════════════════════════");
         Print("📊 MACD KESİŞİM #", totalMACDCrosses);
         Print("Yön: ", (macdCross > 0 ? "🟢 YUKARI (Bullish)" : "🔴 AŞAĞI (Bearish)"));
         Print("Zaman: ", TimeToString(lastMACDCrossTime));
         Print("MACD Main: ", DoubleToString(macd_main[1], 5));
         Print("MACD Signal: ", DoubleToString(macd_signal[1], 5));
         Print("═══════════════════════════════════════");
      }
   }
   
   // Her iki sinyal de var mı kontrol et
   if(lastStochCrossType == 0 || lastMACDCrossType == 0)
   {
      if(EnableDebugLogs && (stochCross != 0 || macdCross != 0))
      {
         Print("⚠️ Henüz her iki sinyal de yok");
         Print("   Stochastic: ", (lastStochCrossType != 0 ? "✓" : "✗"));
         Print("   MACD: ", (lastMACDCrossType != 0 ? "✓" : "✗"));
      }
      return; // Henüz her iki sinyal de yok
   }
   
   // Sinyaller aynı yönde mi?
   if(lastStochCrossType != lastMACDCrossType)
   {
      if(EnableDebugLogs)
      {
         Print("⚠️ Sinyaller FARKLI yönlerde!");
         Print("   Stochastic: ", (lastStochCrossType > 0 ? "YUKARI" : "AŞAĞI"));
         Print("   MACD: ", (lastMACDCrossType > 0 ? "YUKARI" : "AŞAĞI"));
      }
      return; // Farklı yönlerde
   }
   
   // Maksimum mum sayısı içinde mi kontrol et
   int candlesDiff = CandlesBetween(lastStochCrossTime, lastMACDCrossTime);
   if(candlesDiff > MaxCandlesForSignal)
   {
      if(EnableDebugLogs)
      {
         Print("⚠️ Sinyaller arasında çok fazla mum: ", candlesDiff, " > ", MaxCandlesForSignal);
      }
      return;
   }
   
   // 🎯 GEÇERLİ SİNYAL VAR!
   totalSignals++;
   string signalType = (lastStochCrossType > 0) ? "LONG" : "SHORT";
   
   Print("╔════════════════════════════════════════╗");
   Print("║      ✅ ", signalType, " SİNYALİ #", totalSignals, "           ║");
   Print("╠════════════════════════════════════════╣");
   Print("║ Mum farkı: ", candlesDiff, " / ", MaxCandlesForSignal);
   Print("║ Stochastic: ", (lastStochCrossType > 0 ? "🟢 YUKARI" : "🔴 AŞAĞI"));
   Print("║ MACD: ", (lastMACDCrossType > 0 ? "🟢 YUKARI" : "🔴 AŞAĞI"));
   Print("║ Fiyat: ", DoubleToString(close[1], 5));
   Print("╚════════════════════════════════════════╝");
   
   // İşlem aç
   if(signalType == "LONG")
      OpenPosition(ORDER_TYPE_BUY, bb_lower[1], close[1]);
   else
      OpenPosition(ORDER_TYPE_SELL, bb_upper[1], close[1]);
   
   // Sinyalleri sıfırla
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
   
   // Yukarı kesişim
   if(prevDiff < 0 && currDiff > 0)
      return 1;
   
   // Aşağı kesişim
   if(prevDiff > 0 && currDiff < 0)
      return -1;
   
   return 0; // Kesişim yok
}

//+------------------------------------------------------------------+
//| İki zaman arasındaki mum sayısını hesapla (MT5 uyumlu)          |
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
//| Otomatik fill policy seçimi                                      |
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
   
   // SL ve TP hesapla
   double sl = NormalizeDouble(slPrice, digits);
   double risk = MathAbs(entryPrice - sl);
   
   // Minimum risk kontrolü
   if(risk < 10 * point)
   {
      Print("⚠️ Risk çok düşük (", DoubleToString(risk/point, 1), " pip), işlem atlandı");
      return;
   }
   
   double tp = 0;
   if(orderType == ORDER_TYPE_BUY)
      tp = NormalizeDouble(entryPrice + (risk * RiskRewardRatio), digits);
   else
      tp = NormalizeDouble(entryPrice - (risk * RiskRewardRatio), digits);
   
   // Trade request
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
      Print("   Retcode: ", result.retcode);
      return;
   }
   
   if(result.retcode == TRADE_RETCODE_DONE || result.retcode == TRADE_RETCODE_PLACED)
   {
      totalTrades++;
      Print("╔════════════════════════════════════════╗");
      Print("║     ✅ İŞLEM AÇILDI #", totalTrades, "               ║");
      Print("╠════════════════════════════════════════╣");
      Print("║ Tür: ", (orderType == ORDER_TYPE_BUY ? "🟢 LONG" : "🔴 SHORT"));
      Print("║ Giriş: ", entryPrice);
      Print("║ SL: ", sl);
      Print("║ TP: ", tp);
      Print("║ Risk: ", DoubleToString(risk/point, 0), " pip");
      Print("║ Hedef: ", DoubleToString((risk*RiskRewardRatio)/point, 0), " pip");
      Print("║ R:R: 1:", RiskRewardRatio);
      Print("╚════════════════════════════════════════╝");
   }
   else
   {
      Print("❌ İşlem başarısız! Retcode: ", result.retcode);
      Print("   Açıklama: ", result.comment);
   }
}

//+------------------------------------------------------------------+
