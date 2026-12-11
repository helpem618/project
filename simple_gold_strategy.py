import requests
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import warnings
warnings.filterwarnings('ignore')

class SimpleGoldStrategy:
    def __init__(self):
        self.forex_api_url = "https://api.frankfurter.app"
        
    def fetch_current_gold_price(self):
        """Fetch current gold price from a free API"""
        try:
            # Using metals-api free endpoint
            response = requests.get("https://api.metals.live/v1/spot/gold", timeout=10)
            if response.status_code == 200:
                data = response.json()
                return float(data['price'])
            else:
                # Fallback to mock current price
                return 2650.0
        except Exception as e:
            print(f"API hatası, mock veri kullanılıyor: {e}")
            return 2650.0
    
    def fetch_historical_forex(self, days=30):
        """Fetch historical USD exchange rates"""
        try:
            end_date = datetime.now().strftime('%Y-%m-%d')
            start_date = (datetime.now() - timedelta(days=days)).strftime('%Y-%m-%d')
            
            url = f"{self.forex_api_url}/{start_date}..{end_date}"
            params = {'base': 'EUR', 'symbols': 'USD'}
            response = requests.get(url, params=params, timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                df = pd.DataFrame(data['rates']).T
                df.index = pd.to_datetime(df.index)
                return df
            else:
                return self.create_mock_forex_data(days)
        except Exception as e:
            print(f"Forex API hatası, mock veri kullanılıyor: {e}")
            return self.create_mock_forex_data(days)
    
    def create_mock_forex_data(self, days):
        """Create mock forex data"""
        dates = pd.date_range(end=datetime.now(), periods=days, freq='D')
        np.random.seed(42)
        usd_rates = np.random.normal(1.08, 0.02, days)
        return pd.DataFrame({'USD': usd_rates}, index=dates)
    
    def create_mock_gold_data(self, days=365):
        """Create realistic mock gold price data"""
        dates = pd.date_range(end=datetime.now(), periods=days, freq='D')
        
        np.random.seed(42)
        base_price = 2000
        returns = np.random.normal(0.0005, 0.015, days)
        
        prices = [base_price]
        for ret in returns[1:]:
            # Add some trend and volatility
            trend = 0.0002  # slight upward trend
            volatility = 0.02
            new_price = prices[-1] * (1 + ret + trend + np.random.normal(0, volatility))
            prices.append(max(new_price, base_price * 0.5))  # prevent negative prices
        
        return pd.DataFrame({
            'gold_price': prices
        }, index=dates)
    
    def calculate_indicators(self, df):
        """Calculate technical indicators"""
        # Moving averages
        df['sma_10'] = df['gold_price'].rolling(window=10).mean()
        df['sma_20'] = df['gold_price'].rolling(window=20).mean()
        df['sma_50'] = df['gold_price'].rolling(window=50).mean()
        
        # RSI
        delta = df['gold_price'].diff()
        gain = (delta.where(delta > 0, 0)).rolling(window=14).mean()
        loss = (-delta.where(delta < 0, 0)).rolling(window=14).mean()
        rs = gain / loss
        df['rsi'] = 100 - (100 / (1 + rs))
        
        # Price change percentage
        df['price_change_pct'] = df['gold_price'].pct_change() * 100
        
        return df
    
    def generate_signals(self, df):
        """Generate buy/sell signals"""
        df = self.calculate_indicators(df)
        df['signal'] = 0
        
        # Strategy 1: Moving Average Crossover
        ma_buy = (df['sma_10'] > df['sma_20']) & (df['sma_10'].shift(1) <= df['sma_20'].shift(1))
        ma_sell = (df['sma_10'] < df['sma_20']) & (df['sma_10'].shift(1) >= df['sma_20'].shift(1))
        
        # Strategy 2: RSI Oversold/Overbought
        rsi_buy = df['rsi'] < 30
        rsi_sell = df['rsi'] > 70
        
        # Strategy 3: Price momentum
        momentum_buy = (df['price_change_pct'] > 2) & (df['rsi'] < 60)
        momentum_sell = (df['price_change_pct'] < -2) & (df['rsi'] > 40)
        
        # Combine signals
        df.loc[ma_buy | rsi_buy | momentum_buy, 'signal'] = 1  # Buy
        df.loc[ma_sell | rsi_sell | momentum_sell, 'signal'] = -1  # Sell
        
        return df
    
    def backtest(self, df, initial_capital=10000):
        """Simple backtesting"""
        df['position'] = df['signal'].replace(0, method='ffill').fillna(0)
        df['returns'] = df['gold_price'].pct_change()
        df['strategy_returns'] = df['position'].shift(1) * df['returns']
        df['cumulative_returns'] = (1 + df['strategy_returns']).cumprod()
        df['portfolio_value'] = initial_capital * df['cumulative_returns']
        
        # Buy and hold
        df['buy_hold_returns'] = (1 + df['returns']).cumprod()
        df['buy_hold_value'] = initial_capital * df['buy_hold_returns']
        
        return df
    
    def calculate_metrics(self, df):
        """Calculate performance metrics"""
        final_value = df['portfolio_value'].iloc[-1]
        buy_hold_final = df['buy_hold_value'].iloc[-1]
        initial_capital = 10000
        
        strategy_return = (final_value / initial_capital - 1) * 100
        buy_hold_return = (buy_hold_final / initial_capital - 1) * 100
        
        # Volatility
        strategy_vol = df['strategy_returns'].std() * np.sqrt(252) * 100
        buy_hold_vol = df['returns'].std() * np.sqrt(252) * 100
        
        # Win rate
        winning_trades = df[df['strategy_returns'] > 0]
        total_trades = df[df['strategy_returns'] != 0]
        win_rate = len(winning_trades) / len(total_trades) * 100 if len(total_trades) > 0 else 0
        
        return {
            'strategy_return': strategy_return,
            'buy_hold_return': buy_hold_return,
            'strategy_volatility': strategy_vol,
            'buy_hold_volatility': buy_hold_vol,
            'win_rate': win_rate,
            'total_trades': len(total_trades)
        }

def main():
    print("🔍 Altın Trading Stratejisi Analizi Başlatılıyor...")
    print("=" * 50)
    
    strategy = SimpleGoldStrategy()
    
    # Get current data
    print("📊 Güncel veriler alınıyor...")
    current_gold = strategy.fetch_current_gold_price()
    forex_data = strategy.fetch_historical_forex(30)
    
    print(f"💰 Güncel Altın Fiyatı: ${current_gold:.2f}")
    if forex_data is not None and 'USD' in forex_data.columns:
        current_usd_eur = forex_data['USD'].iloc[-1]
        print(f"💱 EUR/USD Kuru: {current_usd_eur:.4f}")
    
    # Create historical data and run strategy
    print("\n📈 Geçmiş veriler ve teknik analiz yapılıyor...")
    gold_data = strategy.create_mock_gold_data(365)
    
    # Update the last price to current
    gold_data.iloc[-1, gold_data.columns.get_loc('gold_price')] = current_gold
    
    signals_data = strategy.generate_signals(gold_data)
    backtest_results = strategy.backtest(signals_data)
    metrics = strategy.calculate_metrics(backtest_results)
    
    # Display results
    print("\n🎯 PERFORMANS SONUÇLARI")
    print("=" * 50)
    print(f"📊 Strateji Toplam Getiri: {metrics['strategy_return']:.2f}%")
    print(f"📊 Buy & Hold Getiri: {metrics['buy_hold_return']:.2f}%")
    print(f"📊 Strateji Volatilite: {metrics['strategy_volatility']:.2f}%")
    print(f"📊 Buy & Hold Volatilite: {metrics['buy_hold_volatility']:.2f}%")
    print(f"🎯 Başarı Oranı: {metrics['win_rate']:.1f}%")
    print(f"🔢 Toplam İşlem: {metrics['total_trades']}")
    
    # Recent signals
    recent_signals = signals_data[signals_data['signal'] != 0].tail(10)
    if not recent_signals.empty:
        print("\n🚦 SON 10 TİCARET SİNYALİ")
        print("=" * 50)
        for date, row in recent_signals.iterrows():
            signal_type = "🟢 ALIŞ" if row['signal'] == 1 else "🔴 SATIŞ"
            print(f"{date.strftime('%Y-%m-%d')}: {signal_type} - Fiyat: ${row['gold_price']:.2f} - RSI: {row['rsi']:.1f}")
    
    # Current recommendation
    current_signals = signals_data.iloc[-1]
    print(f"\n💡 GÜNCEL DURUM ANALIZI")
    print("=" * 50)
    print(f"📊 Güncel RSI: {current_signals['rsi']:.1f}")
    print(f"📊 SMA 10: ${current_signals['sma_10']:.2f}")
    print(f"📊 SMA 20: ${current_signals['sma_20']:.2f}")
    
    if current_signals['signal'] == 1:
        print("🟢 TAVSİYE: ALIŞ SİNYALİ")
    elif current_signals['signal'] == -1:
        print("🔴 TAVSİYE: SATIŞ SİNYALİ")
    else:
        print("🟡 TAVSİYE: BEKLE")
    
    # Risk warnings
    print(f"\n⚠️ RİSK UYARILARI")
    print("=" * 50)
    if metrics['strategy_volatility'] > 25:
        print("🔥 Yüksek volatilite - Risk yönetimi önemli!")
    if metrics['win_rate'] < 50:
        print("📉 Düşük başarı oranı - Stratejinin gözden geçirilmesi gerekebilir")
    if current_signals['rsi'] > 70:
        print("🔴 RSI aşırı alım bölgesinde - Satış riski yüksek")
    elif current_signals['rsi'] < 30:
        print("🟢 RSI aşırı satım bölgesinde - Alış fırsatı olabilir")

if __name__ == "__main__":
    main()