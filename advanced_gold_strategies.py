import pandas as pd
import numpy as np
import requests
from datetime import datetime, timedelta
import warnings
warnings.filterwarnings('ignore')

class RiskManager:
    """3RR (3:1 Risk-Reward) Risk Management System"""
    
    def __init__(self, risk_per_trade=0.02, reward_ratio=3.0):
        self.risk_per_trade = risk_per_trade  # 2% risk per trade
        self.reward_ratio = reward_ratio      # 3:1 reward ratio
        
    def calculate_position_size(self, balance, entry_price, stop_loss):
        """Calculate position size based on risk management"""
        risk_amount = balance * self.risk_per_trade
        price_risk = abs(entry_price - stop_loss)
        
        if price_risk == 0:
            return 0
        
        position_size = risk_amount / price_risk
        return min(position_size, balance * 0.1)  # Max 10% of balance per trade
    
    def calculate_targets(self, entry_price, stop_loss, is_long=True):
        """Calculate take profit based on 3RR"""
        risk = abs(entry_price - stop_loss)
        reward = risk * self.reward_ratio
        
        if is_long:
            take_profit = entry_price + reward
        else:
            take_profit = entry_price - reward
            
        return take_profit

class GoldStrategyEngine:
    def __init__(self, initial_balance=100):
        self.initial_balance = initial_balance
        self.risk_manager = RiskManager()
        
    def fetch_gold_data(self, days=365):
        """Enhanced mock gold data with more realistic patterns"""
        dates = pd.date_range(end=datetime.now(), periods=days, freq='D')
        np.random.seed(42)
        
        # Base trend with seasonal patterns
        base_price = 2000
        trend = np.linspace(0, 0.3, days)  # 30% upward trend over year
        seasonal = np.sin(np.linspace(0, 4*np.pi, days)) * 0.05  # Seasonal volatility
        
        # Add realistic volatility clusters
        volatility = np.random.normal(0.015, 0.005, days)
        volatility = np.abs(volatility)  # Ensure positive volatility
        
        prices = [base_price]
        for i in range(1, days):
            daily_return = np.random.normal(trend[i]/365 + seasonal[i]/100, volatility[i])
            new_price = prices[-1] * (1 + daily_return)
            prices.append(max(new_price, base_price * 0.3))  # Floor price
        
        # Add volume data
        volume = np.random.lognormal(10, 0.5, days)
        
        return pd.DataFrame({
            'price': prices,
            'volume': volume,
            'high': [p * (1 + abs(np.random.normal(0, 0.01))) for p in prices],
            'low': [p * (1 - abs(np.random.normal(0, 0.01))) for p in prices],
            'open': prices,
            'close': prices
        }, index=dates)

class Strategy1_TrendFollowing:
    """Trend Following Strategy with EMA Crossover"""
    
    def __init__(self, fast_ema=12, slow_ema=26, signal_ema=9):
        self.fast_ema = fast_ema
        self.slow_ema = slow_ema
        self.signal_ema = signal_ema
        
    def generate_signals(self, df):
        df = df.copy()
        
        # EMA calculations
        df['ema_fast'] = df['close'].ewm(span=self.fast_ema).mean()
        df['ema_slow'] = df['close'].ewm(span=self.slow_ema).mean()
        df['macd'] = df['ema_fast'] - df['ema_slow']
        df['signal_line'] = df['macd'].ewm(span=self.signal_ema).mean()
        
        # Trend strength
        df['trend_strength'] = (df['ema_fast'] / df['ema_slow'] - 1) * 100
        
        # Generate signals
        df['signal'] = 0
        
        # Long signals
        long_condition = (
            (df['macd'] > df['signal_line']) & 
            (df['macd'].shift(1) <= df['signal_line'].shift(1)) &
            (df['trend_strength'] > 0.5)
        )
        
        # Short signals  
        short_condition = (
            (df['macd'] < df['signal_line']) & 
            (df['macd'].shift(1) >= df['signal_line'].shift(1)) &
            (df['trend_strength'] < -0.5)
        )
        
        df.loc[long_condition, 'signal'] = 1
        df.loc[short_condition, 'signal'] = -1
        
        return df

class Strategy2_MeanReversion:
    """Mean Reversion Strategy with Bollinger Bands and RSI"""
    
    def __init__(self, bb_period=20, bb_std=2, rsi_period=14):
        self.bb_period = bb_period
        self.bb_std = bb_std
        self.rsi_period = rsi_period
        
    def generate_signals(self, df):
        df = df.copy()
        
        # Bollinger Bands
        df['bb_middle'] = df['close'].rolling(window=self.bb_period).mean()
        bb_std = df['close'].rolling(window=self.bb_period).std()
        df['bb_upper'] = df['bb_middle'] + (bb_std * self.bb_std)
        df['bb_lower'] = df['bb_middle'] - (bb_std * self.bb_std)
        
        # RSI
        delta = df['close'].diff()
        gain = (delta.where(delta > 0, 0)).rolling(window=self.rsi_period).mean()
        loss = (-delta.where(delta < 0, 0)).rolling(window=self.rsi_period).mean()
        rs = gain / loss
        df['rsi'] = 100 - (100 / (1 + rs))
        
        # BB Position
        df['bb_position'] = (df['close'] - df['bb_lower']) / (df['bb_upper'] - df['bb_lower'])
        
        df['signal'] = 0
        
        # Long signals (oversold)
        long_condition = (
            (df['close'] <= df['bb_lower']) & 
            (df['rsi'] < 30) &
            (df['bb_position'] < 0.2)
        )
        
        # Short signals (overbought)
        short_condition = (
            (df['close'] >= df['bb_upper']) & 
            (df['rsi'] > 70) &
            (df['bb_position'] > 0.8)
        )
        
        df.loc[long_condition, 'signal'] = 1
        df.loc[short_condition, 'signal'] = -1
        
        return df

class Strategy3_Breakout:
    """Breakout Strategy with Volume Confirmation"""
    
    def __init__(self, lookback=20, volume_factor=1.5):
        self.lookback = lookback
        self.volume_factor = volume_factor
        
    def generate_signals(self, df):
        df = df.copy()
        
        # Support and Resistance levels
        df['resistance'] = df['high'].rolling(window=self.lookback).max()
        df['support'] = df['low'].rolling(window=self.lookback).min()
        
        # Average volume
        df['avg_volume'] = df['volume'].rolling(window=self.lookback).mean()
        df['volume_spike'] = df['volume'] > (df['avg_volume'] * self.volume_factor)
        
        # Volatility
        df['volatility'] = df['close'].rolling(window=self.lookback).std()
        df['atr'] = df['volatility'] * 2  # Approximate ATR
        
        df['signal'] = 0
        
        # Long breakout signals
        long_condition = (
            (df['close'] > df['resistance'].shift(1)) & 
            (df['volume_spike']) &
            (df['close'].shift(1) <= df['resistance'].shift(2))
        )
        
        # Short breakout signals
        short_condition = (
            (df['close'] < df['support'].shift(1)) & 
            (df['volume_spike']) &
            (df['close'].shift(1) >= df['support'].shift(2))
        )
        
        df.loc[long_condition, 'signal'] = 1
        df.loc[short_condition, 'signal'] = -1
        
        return df

class Strategy4_Momentum:
    """Momentum Strategy with Stochastic and Price Rate of Change"""
    
    def __init__(self, stoch_k=14, stoch_d=3, roc_period=10):
        self.stoch_k = stoch_k
        self.stoch_d = stoch_d
        self.roc_period = roc_period
        
    def generate_signals(self, df):
        df = df.copy()
        
        # Stochastic Oscillator
        low_min = df['low'].rolling(window=self.stoch_k).min()
        high_max = df['high'].rolling(window=self.stoch_k).max()
        df['stoch_k'] = 100 * (df['close'] - low_min) / (high_max - low_min)
        df['stoch_d'] = df['stoch_k'].rolling(window=self.stoch_d).mean()
        
        # Rate of Change
        df['roc'] = ((df['close'] / df['close'].shift(self.roc_period)) - 1) * 100
        
        # Price momentum
        df['momentum'] = df['close'] / df['close'].shift(10) - 1
        
        df['signal'] = 0
        
        # Long momentum signals
        long_condition = (
            (df['stoch_k'] > df['stoch_d']) & 
            (df['stoch_k'].shift(1) <= df['stoch_d'].shift(1)) &
            (df['stoch_k'] > 20) & (df['stoch_k'] < 80) &
            (df['roc'] > 2) &
            (df['momentum'] > 0.01)
        )
        
        # Short momentum signals
        short_condition = (
            (df['stoch_k'] < df['stoch_d']) & 
            (df['stoch_k'].shift(1) >= df['stoch_d'].shift(1)) &
            (df['stoch_k'] > 20) & (df['stoch_k'] < 80) &
            (df['roc'] < -2) &
            (df['momentum'] < -0.01)
        )
        
        df.loc[long_condition, 'signal'] = 1
        df.loc[short_condition, 'signal'] = -1
        
        return df

class Strategy5_MultiTimeframe:
    """Multi-Timeframe Strategy combining different indicators"""
    
    def __init__(self):
        pass
        
    def generate_signals(self, df):
        df = df.copy()
        
        # Multiple moving averages
        df['sma_10'] = df['close'].rolling(window=10).mean()
        df['sma_20'] = df['close'].rolling(window=20).mean()
        df['sma_50'] = df['close'].rolling(window=50).mean()
        df['ema_21'] = df['close'].ewm(span=21).mean()
        
        # Williams %R
        high_max = df['high'].rolling(window=14).max()
        low_min = df['low'].rolling(window=14).min()
        df['williams_r'] = -100 * (high_max - df['close']) / (high_max - low_min)
        
        # CCI (Commodity Channel Index)
        tp = (df['high'] + df['low'] + df['close']) / 3
        sma_tp = tp.rolling(window=20).mean()
        mad = tp.rolling(window=20).apply(lambda x: np.mean(np.abs(x - x.mean())))
        df['cci'] = (tp - sma_tp) / (0.015 * mad)
        
        # ADX approximation
        df['atr'] = df['close'].rolling(window=14).std() * np.sqrt(14)
        
        df['signal'] = 0
        
        # Multi-condition long signals
        long_condition = (
            (df['sma_10'] > df['sma_20']) & 
            (df['sma_20'] > df['sma_50']) &
            (df['close'] > df['ema_21']) &
            (df['williams_r'] > -80) & (df['williams_r'] < -20) &
            (df['cci'] > -100) & (df['cci'] < 100)
        )
        
        # Multi-condition short signals
        short_condition = (
            (df['sma_10'] < df['sma_20']) & 
            (df['sma_20'] < df['sma_50']) &
            (df['close'] < df['ema_21']) &
            (df['williams_r'] > -20) &
            (df['cci'] > 100)
        )
        
        df.loc[long_condition, 'signal'] = 1
        df.loc[short_condition, 'signal'] = -1
        
        return df

class BacktestEngine:
    def __init__(self, initial_balance=100):
        self.initial_balance = initial_balance
        self.risk_manager = RiskManager()
        
    def backtest_strategy(self, df, strategy_name):
        """Backtest with 3RR risk management"""
        df = df.copy()
        
        balance = self.initial_balance
        position = 0
        entry_price = 0
        stop_loss = 0
        take_profit = 0
        trades = []
        
        balances = []
        
        for i, (date, row) in enumerate(df.iterrows()):
            current_price = row['close']
            
            # Close position if stop loss or take profit hit
            if position != 0:
                if position > 0:  # Long position
                    if current_price <= stop_loss or current_price >= take_profit:
                        # Close position
                        pnl = position * (current_price - entry_price)
                        balance += pnl
                        
                        trades.append({
                            'entry_date': entry_date,
                            'exit_date': date,
                            'entry_price': entry_price,
                            'exit_price': current_price,
                            'position_size': position,
                            'pnl': pnl,
                            'type': 'Long',
                            'exit_reason': 'SL' if current_price <= stop_loss else 'TP'
                        })
                        
                        position = 0
                        
                elif position < 0:  # Short position
                    if current_price >= stop_loss or current_price <= take_profit:
                        # Close position
                        pnl = position * (entry_price - current_price)
                        balance += pnl
                        
                        trades.append({
                            'entry_date': entry_date,
                            'exit_date': date,
                            'entry_price': entry_price,
                            'exit_price': current_price,
                            'position_size': abs(position),
                            'pnl': pnl,
                            'type': 'Short',
                            'exit_reason': 'SL' if current_price >= stop_loss else 'TP'
                        })
                        
                        position = 0
            
            # Open new position
            if position == 0 and row['signal'] != 0 and balance > 10:  # Min $10 to trade
                entry_price = current_price
                entry_date = date
                
                if row['signal'] == 1:  # Long signal
                    # Calculate stop loss (2% below entry)
                    stop_loss = entry_price * 0.98
                    take_profit = self.risk_manager.calculate_targets(entry_price, stop_loss, True)
                    position_size = self.risk_manager.calculate_position_size(balance, entry_price, stop_loss)
                    position = position_size / entry_price  # Convert to units
                    
                elif row['signal'] == -1:  # Short signal
                    # Calculate stop loss (2% above entry)
                    stop_loss = entry_price * 1.02
                    take_profit = self.risk_manager.calculate_targets(entry_price, stop_loss, False)
                    position_size = self.risk_manager.calculate_position_size(balance, entry_price, stop_loss)
                    position = -(position_size / entry_price)  # Negative for short
            
            balances.append(balance)
        
        # Close any remaining position
        if position != 0:
            current_price = df.iloc[-1]['close']
            if position > 0:
                pnl = position * (current_price - entry_price)
            else:
                pnl = position * (entry_price - current_price)
            balance += pnl
            
            trades.append({
                'entry_date': entry_date,
                'exit_date': df.index[-1],
                'entry_price': entry_price,
                'exit_price': current_price,
                'position_size': abs(position),
                'pnl': pnl,
                'type': 'Long' if position > 0 else 'Short',
                'exit_reason': 'End'
            })
        
        return {
            'final_balance': balance,
            'trades': trades,
            'balance_history': balances,
            'strategy_name': strategy_name
        }
    
    def calculate_metrics(self, backtest_result):
        """Calculate comprehensive performance metrics"""
        trades = backtest_result['trades']
        if not trades:
            return {'total_trades': 0}
        
        trades_df = pd.DataFrame(trades)
        
        # Basic metrics
        total_return = (backtest_result['final_balance'] / self.initial_balance - 1) * 100
        total_trades = len(trades)
        winning_trades = len(trades_df[trades_df['pnl'] > 0])
        losing_trades = len(trades_df[trades_df['pnl'] < 0])
        win_rate = (winning_trades / total_trades * 100) if total_trades > 0 else 0
        
        # Risk metrics
        if winning_trades > 0 and losing_trades > 0:
            avg_win = trades_df[trades_df['pnl'] > 0]['pnl'].mean()
            avg_loss = trades_df[trades_df['pnl'] < 0]['pnl'].mean()
            profit_factor = abs(avg_win * winning_trades / (avg_loss * losing_trades))
        else:
            avg_win = trades_df[trades_df['pnl'] > 0]['pnl'].mean() if winning_trades > 0 else 0
            avg_loss = trades_df[trades_df['pnl'] < 0]['pnl'].mean() if losing_trades > 0 else 0
            profit_factor = float('inf') if losing_trades == 0 and winning_trades > 0 else 0
        
        # Drawdown calculation
        balance_history = backtest_result['balance_history']
        peak = self.initial_balance
        max_drawdown = 0
        for balance in balance_history:
            if balance > peak:
                peak = balance
            drawdown = (peak - balance) / peak * 100
            if drawdown > max_drawdown:
                max_drawdown = drawdown
        
        # Sharpe ratio approximation
        returns = [balance_history[i] / balance_history[i-1] - 1 for i in range(1, len(balance_history))]
        if returns and np.std(returns) > 0:
            sharpe_ratio = np.mean(returns) / np.std(returns) * np.sqrt(252)  # Annualized
        else:
            sharpe_ratio = 0
        
        return {
            'strategy_name': backtest_result['strategy_name'],
            'final_balance': backtest_result['final_balance'],
            'total_return': total_return,
            'total_trades': total_trades,
            'winning_trades': winning_trades,
            'losing_trades': losing_trades,
            'win_rate': win_rate,
            'avg_win': avg_win,
            'avg_loss': avg_loss,
            'profit_factor': profit_factor,
            'max_drawdown': max_drawdown,
            'sharpe_ratio': sharpe_ratio,
            'risk_reward_achieved': abs(avg_win / avg_loss) if avg_loss != 0 else 0
        }

def main():
    print("🚀 5 Gelişmiş Altın Trading Stratejisi - 3RR Risk Yönetimi")
    print("💰 Başlangıç Sermaye: $100")
    print("📊 Risk-Reward Oranı: 3:1")
    print("⚖️ Risk Per Trade: 2%")
    print("=" * 60)
    
    # Initialize engine and get data
    engine = GoldStrategyEngine(initial_balance=100)
    backtest_engine = BacktestEngine(initial_balance=100)
    
    print("📈 Altın verisi oluşturuluyor...")
    gold_data = engine.fetch_gold_data(365)
    
    # Initialize strategies
    strategies = {
        "1️⃣ Trend Following": Strategy1_TrendFollowing(),
        "2️⃣ Mean Reversion": Strategy2_MeanReversion(), 
        "3️⃣ Breakout": Strategy3_Breakout(),
        "4️⃣ Momentum": Strategy4_Momentum(),
        "5️⃣ Multi-Timeframe": Strategy5_MultiTimeframe()
    }
    
    results = []
    
    print("\n🔄 Stratejiler test ediliyor...")
    for name, strategy in strategies.items():
        print(f"Testing {name}...")
        
        # Generate signals
        signals_df = strategy.generate_signals(gold_data)
        
        # Backtest
        backtest_result = backtest_engine.backtest_strategy(signals_df, name)
        metrics = backtest_engine.calculate_metrics(backtest_result)
        
        results.append(metrics)
    
    # Sort by total return
    results.sort(key=lambda x: x.get('total_return', -999), reverse=True)
    
    print("\n🏆 STRATEJİ PERFORMANS SIRALAMASI")
    print("=" * 60)
    
    for i, result in enumerate(results, 1):
        if result.get('total_trades', 0) > 0:
            print(f"\n🥇 {i}. {result['strategy_name']}")
            print(f"💵 Final Balance: ${result['final_balance']:.2f}")
            print(f"📈 Total Return: {result['total_return']:.1f}%")
            print(f"🎯 Total Trades: {result['total_trades']}")
            print(f"✅ Win Rate: {result['win_rate']:.1f}%")
            print(f"💰 Avg Win: ${result['avg_win']:.2f}")
            print(f"💸 Avg Loss: ${result['avg_loss']:.2f}")
            print(f"⚡ Profit Factor: {result['profit_factor']:.2f}")
            print(f"📉 Max Drawdown: {result['max_drawdown']:.1f}%")
            print(f"📊 Sharpe Ratio: {result['sharpe_ratio']:.2f}")
            print(f"🎯 R:R Achieved: {result['risk_reward_achieved']:.2f}")
            print("-" * 40)
    
    # Best strategy analysis
    best_strategy = results[0]
    print(f"\n🏅 EN BAŞARILI STRATEJİ: {best_strategy['strategy_name']}")
    print("=" * 60)
    print(f"🚀 {best_strategy['total_return']:.1f}% getiri ile $100 → ${best_strategy['final_balance']:.2f}")
    print(f"📊 {best_strategy['total_trades']} işlem, %{best_strategy['win_rate']:.1f} başarı oranı")
    print(f"💎 Profit Factor: {best_strategy['profit_factor']:.2f}")
    print(f"🛡️ Max Drawdown: %{best_strategy['max_drawdown']:.1f}")
    
    # Risk management effectiveness
    print(f"\n🎯 RİSK YÖNETİMİ ANALİZİ")
    print("=" * 60)
    avg_rr = sum(r.get('risk_reward_achieved', 0) for r in results if r.get('total_trades', 0) > 0) / len([r for r in results if r.get('total_trades', 0) > 0])
    print(f"📈 Ortalama Risk-Reward: {avg_rr:.2f}")
    print(f"🎯 Hedef Risk-Reward: 3.00")
    print(f"✅ 3RR sistemi {'başarılı' if avg_rr >= 2.5 else 'geliştirilmeli'}")
    
    # Trading recommendations
    print(f"\n💡 TRADİNG TAVSİYELERİ")
    print("=" * 60)
    best_win_rate = max(results, key=lambda x: x.get('win_rate', 0))
    print(f"🏆 En yüksek win rate: {best_win_rate['strategy_name']} (%{best_win_rate['win_rate']:.1f})")
    
    best_profit_factor = max(results, key=lambda x: x.get('profit_factor', 0))
    print(f"💰 En yüksek profit factor: {best_profit_factor['strategy_name']} ({best_profit_factor['profit_factor']:.2f})")
    
    lowest_drawdown = min(results, key=lambda x: x.get('max_drawdown', 999))
    print(f"🛡️ En düşük drawdown: {lowest_drawdown['strategy_name']} (%{lowest_drawdown['max_drawdown']:.1f})")

if __name__ == "__main__":
    main()