import requests
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns
from datetime import datetime, timedelta
import warnings
warnings.filterwarnings('ignore')

class GoldDollarDataFetcher:
    def __init__(self):
        self.gold_api_url = "https://api.metals.live/v1/spot"
        self.forex_api_url = "https://api.frankfurter.app"
        
    def fetch_gold_price(self):
        """Fetch current gold price from metals.live API"""
        try:
            response = requests.get(f"{self.gold_api_url}/gold")
            if response.status_code == 200:
                data = response.json()
                return float(data['price'])
            else:
                print(f"Error fetching gold data: {response.status_code}")
                return None
        except Exception as e:
            print(f"Error: {e}")
            return None
    
    def fetch_historical_forex(self, start_date, end_date, base='EUR', symbols='USD,TRY'):
        """Fetch historical forex data using Frankfurter API"""
        try:
            url = f"{self.forex_api_url}/{start_date}..{end_date}"
            params = {'base': base, 'symbols': symbols}
            response = requests.get(url, params=params)
            
            if response.status_code == 200:
                data = response.json()
                return pd.DataFrame(data['rates']).T
            else:
                print(f"Error fetching forex data: {response.status_code}")
                return None
        except Exception as e:
            print(f"Error: {e}")
            return None
    
    def fetch_gold_historical_mock(self, days=365):
        """Create mock historical gold data (since free APIs have limitations)"""
        dates = pd.date_range(end=datetime.now(), periods=days, freq='D')
        
        # Create realistic gold price simulation
        np.random.seed(42)
        base_price = 2000
        returns = np.random.normal(0.0005, 0.02, days)
        prices = [base_price]
        
        for ret in returns[1:]:
            prices.append(prices[-1] * (1 + ret))
        
        return pd.DataFrame({
            'date': dates,
            'gold_price': prices
        }).set_index('date')

class TradingStrategy:
    def __init__(self, gold_data, forex_data):
        self.gold_data = gold_data
        self.forex_data = forex_data
        self.signals = pd.DataFrame()
        
    def calculate_technical_indicators(self):
        """Calculate technical indicators for gold prices"""
        df = self.gold_data.copy()
        
        # Moving averages
        df['sma_10'] = df['gold_price'].rolling(window=10).mean()
        df['sma_30'] = df['gold_price'].rolling(window=30).mean()
        df['sma_50'] = df['gold_price'].rolling(window=50).mean()
        
        # RSI
        delta = df['gold_price'].diff()
        gain = (delta.where(delta > 0, 0)).rolling(window=14).mean()
        loss = (-delta.where(delta < 0, 0)).rolling(window=14).mean()
        rs = gain / loss
        df['rsi'] = 100 - (100 / (1 + rs))
        
        # Bollinger Bands
        df['bb_middle'] = df['gold_price'].rolling(window=20).mean()
        bb_std = df['gold_price'].rolling(window=20).std()
        df['bb_upper'] = df['bb_middle'] + (bb_std * 2)
        df['bb_lower'] = df['bb_middle'] - (bb_std * 2)
        
        # MACD
        exp1 = df['gold_price'].ewm(span=12).mean()
        exp2 = df['gold_price'].ewm(span=26).mean()
        df['macd'] = exp1 - exp2
        df['macd_signal'] = df['macd'].ewm(span=9).mean()
        df['macd_histogram'] = df['macd'] - df['macd_signal']
        
        return df
    
    def generate_signals(self):
        """Generate buy/sell signals based on technical indicators"""
        df = self.calculate_technical_indicators()
        
        # Signal conditions
        df['signal'] = 0
        
        # Moving Average Crossover Strategy
        df.loc[(df['sma_10'] > df['sma_30']) & 
               (df['sma_10'].shift(1) <= df['sma_30'].shift(1)), 'signal'] = 1  # Buy
        
        df.loc[(df['sma_10'] < df['sma_30']) & 
               (df['sma_10'].shift(1) >= df['sma_30'].shift(1)), 'signal'] = -1  # Sell
        
        # RSI oversold/overbought
        df.loc[(df['rsi'] < 30) & (df['signal'] != -1), 'signal'] = 1  # Buy oversold
        df.loc[(df['rsi'] > 70) & (df['signal'] != 1), 'signal'] = -1  # Sell overbought
        
        # Bollinger Bands
        df.loc[(df['gold_price'] < df['bb_lower']) & (df['signal'] != -1), 'signal'] = 1
        df.loc[(df['gold_price'] > df['bb_upper']) & (df['signal'] != 1), 'signal'] = -1
        
        self.signals = df
        return df
    
    def backtest_strategy(self, initial_capital=10000):
        """Backtest the trading strategy"""
        df = self.signals.copy()
        
        # Initialize portfolio
        df['position'] = df['signal'].replace(0, method='ffill').fillna(0)
        df['returns'] = df['gold_price'].pct_change()
        df['strategy_returns'] = df['position'].shift(1) * df['returns']
        df['cumulative_returns'] = (1 + df['strategy_returns']).cumprod()
        df['portfolio_value'] = initial_capital * df['cumulative_returns']
        
        # Buy and hold benchmark
        df['buy_hold_returns'] = (1 + df['returns']).cumprod()
        df['buy_hold_value'] = initial_capital * df['buy_hold_returns']
        
        return df
    
    def calculate_performance_metrics(self, backtest_data):
        """Calculate strategy performance metrics"""
        strategy_returns = backtest_data['strategy_returns'].dropna()
        buy_hold_returns = backtest_data['returns'].dropna()
        
        metrics = {}
        
        # Total return
        metrics['strategy_total_return'] = (backtest_data['portfolio_value'].iloc[-1] / 10000 - 1) * 100
        metrics['buy_hold_total_return'] = (backtest_data['buy_hold_value'].iloc[-1] / 10000 - 1) * 100
        
        # Annualized return
        days = len(strategy_returns)
        metrics['strategy_annualized_return'] = ((1 + strategy_returns.mean()) ** 252 - 1) * 100
        metrics['buy_hold_annualized_return'] = ((1 + buy_hold_returns.mean()) ** 252 - 1) * 100
        
        # Volatility
        metrics['strategy_volatility'] = strategy_returns.std() * np.sqrt(252) * 100
        metrics['buy_hold_volatility'] = buy_hold_returns.std() * np.sqrt(252) * 100
        
        # Sharpe ratio (assuming risk-free rate of 2%)
        rf_rate = 0.02
        metrics['strategy_sharpe'] = (metrics['strategy_annualized_return']/100 - rf_rate) / (metrics['strategy_volatility']/100)
        metrics['buy_hold_sharpe'] = (metrics['buy_hold_annualized_return']/100 - rf_rate) / (metrics['buy_hold_volatility']/100)
        
        # Maximum drawdown
        cumulative = backtest_data['cumulative_returns']
        rolling_max = cumulative.expanding().max()
        drawdown = (cumulative - rolling_max) / rolling_max
        metrics['max_drawdown'] = drawdown.min() * 100
        
        return metrics

def plot_results(data, metrics):
    """Plot the strategy results"""
    fig, axes = plt.subplots(2, 2, figsize=(15, 12))
    fig.suptitle('Altın Trading Stratejisi Analizi', fontsize=16)
    
    # Price and signals
    ax1 = axes[0, 0]
    ax1.plot(data.index, data['gold_price'], label='Altın Fiyatı', alpha=0.7)
    ax1.plot(data.index, data['sma_10'], label='SMA 10', alpha=0.7)
    ax1.plot(data.index, data['sma_30'], label='SMA 30', alpha=0.7)
    
    buy_signals = data[data['signal'] == 1]
    sell_signals = data[data['signal'] == -1]
    
    ax1.scatter(buy_signals.index, buy_signals['gold_price'], color='green', marker='^', 
               s=100, label='Alış Sinyali')
    ax1.scatter(sell_signals.index, sell_signals['gold_price'], color='red', marker='v', 
               s=100, label='Satış Sinyali')
    
    ax1.set_title('Altın Fiyatı ve Trading Sinyalleri')
    ax1.legend()
    ax1.grid(True)
    
    # RSI
    ax2 = axes[0, 1]
    ax2.plot(data.index, data['rsi'], label='RSI')
    ax2.axhline(y=70, color='r', linestyle='--', alpha=0.7, label='Aşırı Alım (70)')
    ax2.axhline(y=30, color='g', linestyle='--', alpha=0.7, label='Aşırı Satım (30)')
    ax2.set_title('RSI İndikatörü')
    ax2.legend()
    ax2.grid(True)
    
    # Portfolio performance
    ax3 = axes[1, 0]
    ax3.plot(data.index, data['portfolio_value'], label='Strateji', linewidth=2)
    ax3.plot(data.index, data['buy_hold_value'], label='Buy & Hold', linewidth=2)
    ax3.set_title('Portföy Değeri Karşılaştırması')
    ax3.legend()
    ax3.grid(True)
    
    # MACD
    ax4 = axes[1, 1]
    ax4.plot(data.index, data['macd'], label='MACD')
    ax4.plot(data.index, data['macd_signal'], label='Sinyal')
    ax4.bar(data.index, data['macd_histogram'], alpha=0.3, label='Histogram')
    ax4.set_title('MACD İndikatörü')
    ax4.legend()
    ax4.grid(True)
    
    plt.tight_layout()
    plt.show()
    
    # Performance metrics
    print("\n=== PERFORMANS METRİKLERİ ===")
    print(f"Strateji Toplam Getiri: {metrics['strategy_total_return']:.2f}%")
    print(f"Buy & Hold Toplam Getiri: {metrics['buy_hold_total_return']:.2f}%")
    print(f"Strateji Yıllık Getiri: {metrics['strategy_annualized_return']:.2f}%")
    print(f"Buy & Hold Yıllık Getiri: {metrics['buy_hold_annualized_return']:.2f}%")
    print(f"Strateji Volatilite: {metrics['strategy_volatility']:.2f}%")
    print(f"Buy & Hold Volatilite: {metrics['buy_hold_volatility']:.2f}%")
    print(f"Strateji Sharpe Oranı: {metrics['strategy_sharpe']:.2f}")
    print(f"Buy & Hold Sharpe Oranı: {metrics['buy_hold_sharpe']:.2f}")
    print(f"Maksimum Düşüş: {metrics['max_drawdown']:.2f}%")

def main():
    print("Altın-Dolar Trading Stratejisi Analizi Başlatılıyor...")
    
    # Data fetcher
    fetcher = GoldDollarDataFetcher()
    
    # Fetch data
    print("Veriler çekiliyor...")
    gold_data = fetcher.fetch_gold_historical_mock(days=365)
    
    # Get current gold price
    current_gold = fetcher.fetch_gold_price()
    if current_gold:
        print(f"Güncel Altın Fiyatı: ${current_gold:.2f}")
    
    # Forex data
    end_date = datetime.now().strftime('%Y-%m-%d')
    start_date = (datetime.now() - timedelta(days=30)).strftime('%Y-%m-%d')
    forex_data = fetcher.fetch_historical_forex(start_date, end_date)
    
    if forex_data is not None:
        print(f"Son 30 günlük EUR/USD oranı: {forex_data['USD'].iloc[-1]:.4f}")
    
    # Create and run strategy
    strategy = TradingStrategy(gold_data, forex_data)
    signals_data = strategy.generate_signals()
    backtest_results = strategy.backtest_strategy()
    performance_metrics = strategy.calculate_performance_metrics(backtest_results)
    
    # Plot results
    plot_results(backtest_results, performance_metrics)
    
    # Recent signals
    recent_signals = signals_data[signals_data['signal'] != 0].tail(5)
    if not recent_signals.empty:
        print("\n=== SON SİNYALLER ===")
        for date, row in recent_signals.iterrows():
            signal_type = "ALIŞ" if row['signal'] == 1 else "SATIŞ"
            print(f"{date.strftime('%Y-%m-%d')}: {signal_type} - Fiyat: ${row['gold_price']:.2f}")

if __name__ == "__main__":
    main()