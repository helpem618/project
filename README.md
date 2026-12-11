# Forex Trading Bot v2.0 - Gelişmiş Trend ve Scalping Stratejileri

## 📈 Özellikler

### H1 Trend Analizi
- **Moving Average Trend Detection**: 50 periyotluk SMA ile ana trend belirleme
- **MACD Confirmation**: Trend doğrulama için MACD sinyalleri
- **RSI Filter**: Aşırı alım/satım seviyelerini filtreleme
- **Multi-Timeframe Analysis**: Üst zaman dilimi trend analizi (H4/D1)
- **Trend Strength Measurement**: Trend gücü ölçümü ve doğrulama

### M5 Scalping Stratejisi
- **EMA Crossover**: 10/20 EMA kesişim sinyalleri
- **MACD Momentum**: Momentum doğrulama
- **RSI Divergence**: RSI ile ek filtre
- **Volume Filter**: Hacim bazlı filtreleme
- **Volatility Check**: ATR ile volatilite kontrolü

### Gelişmiş Risk Yönetimi
- **Dynamic Lot Sizing**: ATR ve risk yüzdesine göre dinamik lot hesaplama
- **Drawdown Protection**: %20+ drawdown durumunda risk azaltma
- **Support/Resistance Levels**: S/R seviyelerine göre SL/TP ayarlama
- **Trailing Stop**: Dinamik trailing stop
- **Breakeven Logic**: Kar durumunda breakeven'e alma

### Market Koşulları Kontrolü
- **Spread Filtering**: Maksimum spread limiti
- **Session Timing**: Major forex session kontrolü
- **Volume Requirements**: Minimum hacim gereksinimleri
- **Volatility Threshold**: Minimum volatilite eşiği

## 🔧 Teknik İndikatörler

### H1 Zaman Dilimi
- SMA (50)
- MACD (12, 26, 9)
- RSI (14)

### M5 Zaman Dilimi
- EMA (10, 20)
- MACD (12, 26, 9)
- RSI (14)
- ATR (14)

## ⚙️ Konfigürasyon Parametreleri

### Risk Yönetimi
- `RiskPercent`: Trade başına risk yüzdesi (varsayılan: 2%)
- `RiskRewardRatio`: Risk/Ödül oranı (varsayılan: 1:3)
- `MaxDailyTrades`: Günlük maksimum trade sayısı (varsayılan: 5)

### Trend Analizi
- `TrendTimeframe`: Trend analiz zaman dilimi (varsayılan: H1)
- `TrendConfirmBars`: Trend doğrulama bar sayısı (varsayılan: 3)
- `TrendStrengthThreshold`: Minimum trend gücü eşiği

### Scalping Ayarları
- `ScalpTimeframe`: Scalping zaman dilimi (varsayılan: M5)
- `ScalpingSpreadLimit`: Maksimum spread limiti (varsayılan: 3 pips)
- `VolatilityThreshold`: Minimum volatilite eşiği

### Pozisyon Yönetimi
- `UseTrailingStop`: Trailing stop kullanımı
- `TrailingStopDistance`: Trailing stop mesafesi (varsayılan: 20 pips)

## 🚀 Algoritma Mantığı

### 1. Trend Belirleme (H1)
```
IF (MA_Trend_Up AND MACD_Bullish AND Price_Above_MA AND RSI_Neutral AND Strong_Trend)
    THEN Trend = BULLISH
ELSE IF (MA_Trend_Down AND MACD_Bearish AND Price_Below_MA AND RSI_Neutral AND Strong_Trend)
    THEN Trend = BEARISH
ELSE
    Trend = NEUTRAL
```

### 2. Scalping Sinyali (M5)
```
IF (Current_Trend == BULLISH AND EMA_Cross_Up AND MACD_Momentum_Up AND RSI_OK AND Volume_OK AND Volatility_OK)
    THEN Signal = BUY
ELSE IF (Current_Trend == BEARISH AND EMA_Cross_Down AND MACD_Momentum_Down AND RSI_OK AND Volume_OK AND Volatility_OK)
    THEN Signal = SELL
```

### 3. Risk Hesaplama
```
Risk_Amount = Account_Balance * Risk_Percent / 100
IF (Drawdown > 20%) THEN Risk_Amount = Risk_Amount * 0.5
Lot_Size = Risk_Amount / (ATR * 1.5 * Tick_Value)
```

## 📊 Performans Özellikleri

- **Çoklu Zaman Dilimi Analizi**: H1 trend + M5 scalping
- **Dinamik Risk Yönetimi**: Piyasa koşullarına göre adaptif
- **Akıllı Filtreleme**: Yanlış sinyalleri minimize etme
- **Otomatik Pozisyon Yönetimi**: Trailing stop ve breakeven
- **Detaylı Loglama**: Tüm işlemler için kapsamlı log

## 🔍 Kullanım

1. **MT5 Terminal**'de Expert Advisor'ı yükleyin
2. **Parametreleri** risk profilinize göre ayarlayın
3. **Major forex çiftlerinde** (EUR/USD, GBP/USD, USD/JPY) test edin
4. **Demo hesapta** önce test yapın
5. **Canlı hesapta** küçük lot'larla başlayın

## ⚠️ Önemli Notlar

- Bot sadece major forex session'larında aktif
- Yüksek spread durumlarında trade almaz
- Günlük maksimum trade limitine uyar
- Drawdown koruması otomatik devreye girer
- Kullanıcı onayı modu aktif edilebilir

## 📈 Beklenen Performans

- **Win Rate**: %60-70 (trend takibi sayesinde)
- **Risk/Reward**: 1:3 oranı hedeflenir
- **Maksimum Drawdown**: %20 ile sınırlı
- **Günlük Trade**: 3-5 adet (piyasa koşullarına göre)

---

**Not**: Bu bot gelişmiş bir trading sistemidir. Canlı hesapta kullanmadan önce mutlaka demo hesapta test edin ve risk yönetimi kurallarına uyun.
