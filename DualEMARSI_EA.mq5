//+------------------------------------------------------------------+
//|                                                 DualEMARSI_EA.mq5 |
//|                                                     Manus AI Team |
//|                                              https://www.manus.im |
//+------------------------------------------------------------------+
#property copyright "Manus AI Team"
#property link      "https://www.manus.im"
#property version   "1.00"
#property description "Dual EMA Crossover with RSI Confirmation Expert Advisor"
#property strict

//--- Input parameters
input double InpLots = 0.1;                               // Lot Size
input int    InpFastEMAPeriod = 50;                       // Fast EMA Period
input int    InpSlowEMAPeriod = 200;                      // Slow EMA Period
input int    InpRSIPeriod = 14;                           // RSI Period
input int    InpATRPeriod = 14;                           // ATR Period
input double InpStopLossMultiplier = 2.0;                 // Stop Loss Multiplier (ATR)
input double InpTakeProfitMultiplier = 4.0;               // Take Profit Multiplier (ATR)
input int    InpMagic = 12345;                            // Magic Number

//--- Global variables
int    fast_ema_handle;
int    slow_ema_handle;
int    rsi_handle;
int    atr_handle;

//+------------------------------------------------------------------+
//| Expert initialization function                                   |
//+------------------------------------------------------------------+
int OnInit()
  {
//--- Create indicator handles
   fast_ema_handle = iMA(NULL, 0, InpFastEMAPeriod, 0, MODE_EMA, PRICE_CLOSE);
   slow_ema_handle = iMA(NULL, 0, InpSlowEMAPeriod, 0, MODE_EMA, PRICE_CLOSE);
   rsi_handle      = iRSI(NULL, 0, InpRSIPeriod, PRICE_CLOSE);
   atr_handle      = iATR(NULL, 0, InpATRPeriod);

//--- Check for valid handles
   if(fast_ema_handle == INVALID_HANDLE || slow_ema_handle == INVALID_HANDLE || rsi_handle == INVALID_HANDLE || atr_handle == INVALID_HANDLE)
     {
      Print("Error creating indicator handles");
      return(INIT_FAILED);
     }

//---
   return(INIT_SUCCEEDED);
  }

//+------------------------------------------------------------------+
//| Expert deinitialization function                                 |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
  {
//--- Release indicator handles
   IndicatorRelease(fast_ema_handle);
   IndicatorRelease(slow_ema_handle);
   IndicatorRelease(rsi_handle);
   IndicatorRelease(atr_handle);
  }

//+------------------------------------------------------------------+
//| Expert tick function                                             |
//+------------------------------------------------------------------+
void OnTick()
  {
//--- Check for new bar
   static datetime prev_time = 0;
   datetime current_time = iTime(NULL, 0, 0);
   if(prev_time == current_time) return;
   prev_time = current_time;

//--- Check for open positions
   if(PositionsTotal() > 0) return;

//--- Get indicator values
   double fast_ema_current[1], fast_ema_prev[1];
   double slow_ema_current[1], slow_ema_prev[1];
   double rsi_current[1];
   double atr_current[1];

   if(CopyBuffer(fast_ema_handle, 0, 0, 1, fast_ema_current) < 1 ||
      CopyBuffer(fast_ema_handle, 0, 1, 1, fast_ema_prev) < 1 ||
      CopyBuffer(slow_ema_handle, 0, 0, 1, slow_ema_current) < 1 ||
      CopyBuffer(slow_ema_handle, 0, 1, 1, slow_ema_prev) < 1 ||
      CopyBuffer(rsi_handle, 0, 0, 1, rsi_current) < 1 ||
      CopyBuffer(atr_handle, 0, 0, 1, atr_current) < 1)
     {
      Print("Error copying indicator buffers");
      return;
     }

   double current_price = SymbolInfoDouble(Symbol(), SYMBOL_ASK);
   double bid_price = SymbolInfoDouble(Symbol(), SYMBOL_BID);

//--- Calculate Stop Loss and Take Profit levels
   double atr_value = atr_current[0];
   double stop_loss_points = atr_value * InpStopLossMultiplier;
   double take_profit_points = atr_value * InpTakeProfitMultiplier;

//--- Buy Signal
   if(fast_ema_current[0] > slow_ema_current[0] && fast_ema_prev[0] <= slow_ema_prev[0] && rsi_current[0] > 50)
     {
      double sl_price = NormalizeDouble(bid_price - stop_loss_points, _Digits);
      double tp_price = NormalizeDouble(bid_price + take_profit_points, _Digits);
      
      // Check if Stop Loss and Take Profit are valid
      if (sl_price < bid_price && tp_price > bid_price)
      {
          PlaceOrder(ORDER_TYPE_BUY, InpLots, Symbol(), bid_price, sl_price, tp_price, InpMagic);
      }
     }

//--- Sell Signal
   if(fast_ema_current[0] < slow_ema_current[0] && fast_ema_prev[0] >= slow_ema_prev[0] && rsi_current[0] < 50)
     {
      double sl_price = NormalizeDouble(current_price + stop_loss_points, _Digits);
      double tp_price = NormalizeDouble(current_price - take_profit_points, _Digits);
      
      // Check if Stop Loss and Take Profit are valid
      if (sl_price > current_price && tp_price < current_price)
      {
          PlaceOrder(ORDER_TYPE_SELL, InpLots, Symbol(), current_price, sl_price, tp_price, InpMagic);
      }
     }
  }

//+------------------------------------------------------------------+
//| Place Order Function                                             |
//+------------------------------------------------------------------+
void PlaceOrder(ENUM_ORDER_TYPE order_type, double lots, string symbol, double price, double sl, double tp, int magic)
  {
   MqlTradeRequest request;
   MqlTradeResult  result;
   ZeroMemory(request);

   request.action   = TRADE_ACTION_DEAL;
   request.symbol   = symbol;
   request.volume   = lots;
   request.price    = price;
   request.sl       = sl;
   request.tp       = tp;
   request.deviation = 10; // Max price deviation in points
   request.type     = order_type;
   request.type_filling = ORDER_FILLING_FOC;
   request.magic    = magic;

   if(!OrderSend(request, result))
     {
      PrintFormat("OrderSend failed, error %d", GetLastError());
     }
   else
     {
      PrintFormat("OrderSend succeeded, result retcode %d", result.retcode);
     }
  }
//+------------------------------------------------------------------+


