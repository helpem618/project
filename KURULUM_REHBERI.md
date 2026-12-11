
# MT5 Forex Trading Bot - Mac Kurulum Rehberi

Bu rehber, Mac bilgisayarınızda MT5 forex trading botunu kurmanız için adım adım talimatlar içerir.

## 🔧 Ön Gereksinimler

### 1. MetaTrader 5 Kurulumu
- Mac'inize MT5'in kurulu olduğundan emin olun
- Minimum macOS sürümü: Catalina (10.15.7)
- MT5'in Wine ile çalıştığını doğrulayın

### 2. Forex Hesabı
- Aktif bir forex broker hesabınız olmalı
- Demo hesap ile test etmeniz önerilir
- Hesabınızın MT5'te bağlı olduğundan emin olun

## 📁 Dosya Konumları

Mac'te MT5 dosyaları şu konumda bulunur:
```
~/Library/Application Support/net.metaquotes.wine.metatrader5/drive_c/Program Files/MetaTrader 5/
```

### MQL5 Klasör Yapısı:
```
MQL5/
├── Experts/          # Expert Advisor dosyaları (.mq5, .ex5)
├── Include/          # Header dosyaları (.mqh)
├── Indicators/       # Özel indikatörler
├── Scripts/          # Script dosyaları
└── Libraries/        # Kütüphane dosyaları
```

## 🚀 Kurulum Adımları

### Adım 1: Dosyaları Kopyalama

1. **Terminal'i açın** (Cmd + Space → "Terminal" yazın)

2. **MT5 klasörünü bulun:**
```bash
find ~ -name "MetaTrader 5" -type d 2>/dev/null
```

3. **MQL5 klasörüne gidin:**
```bash
cd "~/Library/Application Support/net.metaquotes.wine.metatrader5/drive_c/Program Files/MetaTrader 5/MQL5"
```

4. **Bot dosyalarını kopyalayın:**
```bash
# Expert Advisor dosyasını kopyala
cp ~/Documents/MT5_ForexBot/Experts/ForexTradingBot.mq5 ./Experts/

# Include dosyasını kopyala
cp ~/Documents/MT5_ForexBot/Include/ForexBotConfig.mqh ./Include/
```

### Adım 2: MT5 Ayarları

1. **MT5'i açın**

2. **WebRequest API'yi etkinleştirin:**
   - Tools → Options (veya Cmd + ,)
   - "Expert Advisors" sekmesine gidin
   - "Allow WebRequest for listed URL" seçeneğini işaretleyin
   - Gerekirse URL'leri ekleyin

3. **Otomatik trading'i etkinleştirin:**
   - Toolbar'da "Auto Trading" butonuna tıklayın (yeşil olmalı)
   - "Allow DLL imports" seçeneğini etkinleştirin

### Adım 3: Bot'u Derleme

#### Yöntem 1: MetaEditor ile (Önerilen)

1. **MetaEditor'ü açın:**
   - MT5'te F4 tuşuna basın
   - Veya Tools → MetaQuotes Language Editor

2. **Dosyayı açın:**
   - File → Open
   - `Experts/ForexTradingBot.mq5` dosyasını seçin

3. **Derleyin:**
   - F7 tuşuna basın veya Compile butonuna tıklayın
   - Hata yoksa "0 error(s), 0 warning(s)" mesajını görmelisiniz

#### Yöntem 2: Komut Satırı ile

1. **MetaEditor konumunu bulun:**
```bash
find ~ -name "metaeditor64.exe" -type f 2>/dev/null
```

2. **Derleme komutunu çalıştırın:**
```bash
wine "/path/to/metaeditor64.exe" /compile:"/path/to/ForexTradingBot.mq5" /log:"/tmp/compile.log"
```

### Adım 4: Bot'u Grafiğe Ekleme

1. **MT5'te bir grafik açın** (örn: EURUSD)

2. **Navigator panelini açın** (Cmd + N)

3. **Expert Advisors bölümünü genişletin**

4. **ForexTradingBot'u bulun ve grafiğe sürükleyin**

5. **Parametreleri ayarlayın:**
   - Risk yüzdesi: 2.0% (başlangıç için)
   - Kullanıcı onayı: true (güvenlik için)
   - Diğer parametreleri varsayılan bırakın

6. **"OK" butonuna tıklayın**

## ⚙️ Önemli Ayarlar

### Risk Yönetimi Ayarları
```
RiskPercent = 2.0          // %2 risk (muhafazakar)
RiskRewardRatio = 3.0      // 1:3 risk-ödül oranı
MaxDailyTrades = 5         // Günde maksimum 5 işlem
RequireUserConsent = true  // Kullanıcı onayı gerekli
```

### Strateji Ayarları
```
TrendTimeframe = PERIOD_H1    // H1 trend analizi
ScalpTimeframe = PERIOD_M5    // M5 scalping
TrendMA_Period = 50           // 50 periyot MA
FastMA_Period = 10            // 10 periyot hızlı MA
SlowMA_Period = 20            // 20 periyot yavaş MA
```

## 🔍 Test ve Doğrulama

### 1. Demo Hesapta Test
- **Mutlaka** demo hesapta test edin
- En az 1 hafta demo'da çalıştırın
- Sonuçları analiz edin

### 2. Backtest Yapma
1. MT5'te Strategy Tester'ı açın (Ctrl + R)
2. Expert Advisor: ForexTradingBot seçin
3. Sembol ve tarih aralığını ayarlayın
4. Start butonuna tıklayın

### 3. Log Kontrolü
- Terminal → Experts sekmesinde logları kontrol edin
- Hata mesajlarına dikkat edin
- Bot'un düzgün çalıştığından emin olun

## 🚨 Güvenlik Uyarıları

### ⚠️ Kritik Güvenlik Önlemleri:
1. **Kullanıcı onayını aktif tutun** (`RequireUserConsent = true`)
2. **Düşük risk ile başlayın** (maksimum %2)
3. **Demo hesapta test edin**
4. **Stop Loss'ları mutlaka kullanın**
5. **Günlük işlem limitini aşmayın**

### 🔒 Risk Yönetimi:
- Hesabınızın %10'undan fazlasını riske atmayın
- Birden fazla sembolde aynı anda çalıştırmayın
- Piyasa haberlerini takip edin
- Volatilite yüksekken dikkatli olun

## 🛠️ Sorun Giderme

### Derleme Hataları
```
Hata: 'CTrade' - undeclared identifier
Çözüm: #include <Trade\Trade.mqh> satırını kontrol edin
```

```
Hata: Cannot open include file
Çözüm: ForexBotConfig.mqh dosyasının Include klasöründe olduğundan emin olun
```

### Çalışma Sorunları

**Bot çalışmıyor:**
- Auto Trading aktif mi?
- Expert Advisor grafikte gözüküyor mu?
- Terminal'de hata mesajı var mı?

**İşlem açmıyor:**
- Kullanıcı onayı bekliyor olabilir
- Günlük işlem limiti dolmuş olabilir
- Piyasa kapalı olabilir
- Yetersiz bakiye olabilir

**Sinyaller gelmiyor:**
- İndikatör verileri yükleniyor olabilir
- Trend ve scalping sinyalleri uyumsuz olabilir
- RSI filtreleri aktif olabilir

### Mac Özel Sorunlar

**Wine ile ilgili sorunlar:**
```bash
# Wine durumunu kontrol et
wine --version

# MT5 Wine prefix'ini kontrol et
ls -la ~/Library/Application\ Support/net.metaquotes.wine.metatrader5/
```

**Dosya yolu sorunları:**
- Dosya yollarında Türkçe karakter kullanmayın
- Boşluk içeren klasör isimlerinden kaçının
- Büyük/küçük harf duyarlılığına dikkat edin

## 📞 Destek

### Hata Raporlama
Hata ile karşılaştığınızda şunları paylaşın:
1. MT5 build numarası
2. macOS sürümü
3. Hata mesajının tam metni
4. Log dosyası içeriği

### Yararlı Komutlar
```bash
# MT5 log dosyalarını görüntüle
tail -f ~/Library/Application\ Support/net.metaquotes.wine.metatrader5/drive_c/Program\ Files/MetaTrader\ 5/Logs/*.log

# MQL5 dosyalarını listele
ls -la ~/Library/Application\ Support/net.metaquotes.wine.metatrader5/drive_c/Program\ Files/MetaTrader\ 5/MQL5/Experts/

# Wine prefix'i temizle (son çare)
rm -rf ~/Library/Application\ Support/net.metaquotes.wine.metatrader5/
```

## ✅ Kurulum Kontrol Listesi

- [ ] MT5 kurulu ve çalışıyor
- [ ] Forex hesabı bağlı
- [ ] Bot dosyaları doğru konumda
- [ ] WebRequest API etkin
- [ ] Auto Trading aktif
- [ ] Bot başarıyla derlendi
- [ ] Demo hesapta test edildi
- [ ] Risk parametreleri ayarlandı
- [ ] Kullanıcı onayı aktif
- [ ] Log dosyaları kontrol edildi

Kurulum tamamlandıktan sonra bot hazır! Güvenli trading! 🚀
