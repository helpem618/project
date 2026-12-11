//+------------------------------------------------------------------+
//|                                    Triple Indicator Strategy.mq5 |
//|                                  Bollinger + Stochastic + MACD   |
//+------------------------------------------------------------------+
#property copyright "Trading Bot"
#property link      ""
#property version   "1.01"
#property strict

// Input parametreleri
input double   LotSize = 0.01;              // İşlem büyüklüğü
input double   RiskRewardRatio = 2.5;       // Risk/Getiri oranı
input int      MaxCandlesForSignal = 5;     // Sinyal için maksimum mum sayısı
input int      MagicNumber = 234000;        // Magic number
input string   TradeComment = "TripleBot";  // İşlem yorumu

// Bollinger Bands parametreleri
input int      BB_Period = 20;              // Bollinger periyodu
input double   BB_Deviation = 2.0;          // Bollinger standart sapma

// Stochastic parametreleri
input int      Stoch_K_Period = 50;         // Stochastic K periyodu
input int      Stoch_D_Period = 21;         // Stochastic D periyodu
input int      Stoch_Slowing = 8;           // Stochastic slowing

// MACD parametreleri
input int      MACD_Fast = 21;              // MACD hızlı EMA
input int      MACD_Slow = 50;              // MACD yavaş EMA
input int      MACD_Signal = 9;             // MACD sinyal SMA

// Gösterge handle'ları
int handleBB, handleStoch, handleMACD;

// Sinyal takip değişkenleri
datetime lastStochCrossTime = 0;
datetime lastMACDCrossTime = 0;
int lastStochCrossType = 0;  // 1=bullish, -1=bearish, 0=yok
int lastMACDCrossType = 0;   // 1=bullish, -1=bearish, 0=yok

// Minimum bar sayısı (göstergelerin hazır olması için)
int MinBarsRequired = 100;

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
      Print("Göstergeler başlatılamadı!");
      return(INIT_FAILED);
   }
   
   Print("===================================");
   Print("Bot başlatıldı: ", _Symbol);
   Print("Zaman dilimi: ", EnumToString(_Period));
   Print("Lot büyüklüğü: ", LotSize);
   Print("===================================");
   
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
   
   Print("Bot durduruldu.");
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
   if(barsTotal < MinBarsRequired)
   {
      Print("Yeterli veri yok. Mevcut bar: ", barsTotal, " Gerekli: ", MinBarsRequired);
      return;
   }
   
   // Göstergelerin hazır olduğunu kontrol et
   if(BarsCalculated(handleBB) < MinBarsRequired ||
      BarsCalculated(handleStoch) < MinBarsRequired ||
      BarsCalculated(handleMACD) < MinBarsRequired)
   {
      Print("Göstergeler henüz hazır değil, bekleniyor...");
      return;
   }
   
   // Zaten açık pozisyon var mı kontrol et
   if(PositionSelect(_Symbol))
   {
      // Print("Açık pozisyon mevcut, yeni sinyal bekleniyor...");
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
   
   // Array'leri time series olarak ayarla
   ArraySetAsSeries(bb_upper, true);
   ArraySetAsSeries(bb_lower, true);
   ArraySetAsSeries(bb_middle, true);
   ArraySetAsSeries(stoch_k, true);
   ArraySetAsSeries(stoch_d, true);
   ArraySetAsSeries(macd_main, true);
   ArraySetAsSeries(macd_signal, true);
   
   // Gösterge verilerini kopyala (3 mum verisi)
   int copied = 0;
   
   copied = CopyBuffer(handleBB, 1, 0, 3, bb_upper);
   if(copied <= 0) { Print("BB upper buffer kopyalanamadı!"); return; }
   
   copied = CopyBuffer(handleBB, 2, 0, 3, bb_lower);
   if(copied <= 0) { Print("BB lower buffer kopyalanamadı!"); return; }
   
   copied = CopyBuffer(handleBB, 0, 0, 3, bb_middle);
   if(copied <= 0) { Print("BB middle buffer kopyalanamadı!"); return; }
   
   copied = CopyBuffer(handleStoch, 0, 0, 3, stoch_k);
   if(copied <= 0) { Print("Stochastic K buffer kopyalanamadı!"); return; }
   
   copied = CopyBuffer(handleStoch, 1, 0, 3, stoch_d);
   if(copied <= 0) { Print("Stochastic D buffer kopyalanamadı!"); return; }
   
   copied = CopyBuffer(handleMACD, 0, 0, 3, macd_main);
   if(copied <= 0) { Print("MACD main buffer kopyalanamadı!"); return; }
   
   copied = CopyBuffer(handleMACD, 1, 0, 3, macd_signal);
   if(copied <= 0) { Print("MACD signal buffer kopyalanamadı!"); return; }
   
   // Kesişim kontrolü (2=önceki bar, 1=son kapalı bar)
   int stochCross = CheckCrossover(stoch_k[2], stoch_d[2], stoch_k[1], stoch_d[1]);
   int macdCross = CheckCrossover(macd_main[2], macd_signal[2], macd_main[1], macd_signal[1]);
   
   // Stochastic kesişimi tespit edildi
   if(stochCross != 0)
   {
      lastStochCrossTime = iTime(_Symbol, _Period, 1);
      lastStochCrossType = stochCross;
      Print("Stochastic ", (stochCross > 0 ? "yukarı" : "aşağı"), " kesişim tespit edildi!");
   }
   
   // MACD kesişimi tespit edildi
   if(macdCross != 0)
   {
      lastMACDCrossTime = iTime(_Symbol, _Period, 1);
      lastMACDCrossType = macdCross;
      Print("MACD ", (macdCross > 0 ? "yukarı" : "aşağı"), " kesişim tespit edildi!");
   }
   
   // Her iki sinyal de var mı kontrol et
   if(lastStochCrossType == 0 || lastMACDCrossType == 0)
      return; // Henüz her iki sinyal de yok
   
   // Sinyaller aynı yönde mi?
   if(lastStochCrossType != lastMACDCrossType)
      return; // Farklı yönlerde
   
   // Maksimum mum sayısı içinde mi kontrol et
   int candlesDiff = CandlesBetween(lastStochCrossTime, lastMACDCrossTime);
   if(candlesDiff > MaxCandlesForSignal)
   {
      Print("Sinyaller arasında çok fazla mum var: ", candlesDiff);
      return;
   }
   
   // Geçerli sinyal var!
   string signalType = (lastStochCrossType > 0) ? "LONG" : "SHORT";
   Print("========================================");
   Print("✅ ", signalType, " SİNYALİ ALGILANDI!");
   Print("Mum farkı: ", candlesDiff);
   Print("========================================");
   
   // İşlem aç
   if(signalType == "LONG")
      OpenPosition(ORDER_TYPE_BUY, bb_lower[1]);
   else
      OpenPosition(ORDER_TYPE_SELL, bb_upper[1]);
   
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
   // İki zamanın arasındaki bar sayısını hesapla
   datetime times[];
   ArraySetAsSeries(times, true);
   
   int copied = CopyTime(_Symbol, _Period, 0, 100, times);
   if(copied <= 0)
      return 99; // Hata durumunda büyük sayı döndür
   
   int index1 = -1, index2 = -1;
   
   // Zamanları bul
   for(int i = 0; i < copied; i++)
   {
      if(times[i] == time1) index1 = i;
      if(times[i] == time2) index2 = i;
      
      if(index1 >= 0 && index2 >= 0)
         break;
   }
   
   if(index1 < 0 || index2 < 0)
      return 99; // Bulunamadı
   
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
void OpenPosition(ENUM_ORDER_TYPE orderType, double slPrice)
{
   // Sembol bilgilerini al
   double point = SymbolInfoDouble(_Symbol, SYMBOL_POINT);
   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   int digits = (int)SymbolInfoInteger(_Symbol, SYMBOL_DIGITS);
   
   // Spread kontrolü
   double spread = ask - bid;
   if(spread > 10 * point)
   {
      Print("⚠️ Spread çok yüksek: ", DoubleToString(spread / point, 1), " pip");
   }
   
   // Giriş fiyatı
   double entryPrice = (orderType == ORDER_TYPE_BUY) ? ask : bid;
   
   // SL ve TP hesapla
   double sl = NormalizeDouble(slPrice, digits);
   double risk = MathAbs(entryPrice - sl);
   
   // Minimum risk kontrolü
   if(risk < 5 * point)
   {
      Print("⚠️ Risk çok düşük, işlem atlandı");
      return;
   }
   
   double tp = 0;
   
   if(orderType == ORDER_TYPE_BUY)
      tp = NormalizeDouble(entryPrice + (risk * RiskRewardRatio), digits);
   else
      tp = NormalizeDouble(entryPrice - (risk * RiskRewardRatio), digits);
   
   // Trade request hazırla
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
   request.type_filling = GetOrderFilling(_Symbol); // Otomatik fill policy
   
   // İşlemi gönder
   if(!OrderSend(request, result))
   {
      Print("❌ İşlem açılamadı! Hata: ", GetLastError());
      Print("Retcode: ", result.retcode);
      return;
   }
   
   if(result.retcode == TRADE_RETCODE_DONE || result.retcode == TRADE_RETCODE_PLACED)
   {
      Print("========================================");
      Print("✅ ", (orderType == ORDER_TYPE_BUY ? "LONG" : "SHORT"), " POZİSYON AÇILDI");
      Print("Giriş: ", entryPrice);
      Print("Stop Loss: ", sl);
      Print("Take Profit: ", tp);
      Print("Risk: ", DoubleToString(risk / point, 0), " pip");
      Print("Hedef: ", DoubleToString((risk * RiskRewardRatio) / point, 0), " pip");
      Print("R:R Oranı: 1:", RiskRewardRatio);
      Print("========================================");
   }
   else
   {
      Print("❌ İşlem başarısız! Retcode: ", result.retcode);
      Print("Açıklama: ", result.comment);
   }
}

//+------------------------------------------------------------------+
