import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import warnings
warnings.filterwarnings('ignore')

class AggressiveRiskManager:
    """Optimized 3RR Risk Management for $100 capital"""
    
    def __init__(self, risk_per_trade=0.05, reward_ratio=3.0, min_trade_size=10):
        self.risk_per_trade = risk_per_trade  # 5% risk per trade for small capital
        self.reward_ratio = reward_ratio      # 3:1 reward ratio
        self.min_trade_size = min_trade_size  # Minimum $10 per trade
        
    def calculate_position_size(self, balance, entry_price, stop_loss_pct=0.02):
        """Calculate position size with fixed stop loss percentage"""
        if balance < self.min_trade_size:
            return 0
            
        risk_amount = min(balance * self.risk_per_trade, balance - self.min_trade_size)
        position_value = risk_amount / stop_loss_pct  # Based on 2% stop loss
        
        # Ensure position is reasonable
        max_position_value = balance * 0.8  # Max 80% of capital per trade
        position_value = min(position_value, max_position_value)
        
        return max(position_value, self.min_trade_size)

class RealisticGoldData:
    """More realistic gold price simulation"""
    
    def __init__(self):
        pass
    
    def generate_data(self, days=365):
        np.random.seed(42)
        dates = pd.date_range(end=datetime.now(), periods=days, freq='D')
        
        # Start with realistic gold price
        base_price = 1800
        prices = []
        volumes = []
        
        # Generate realistic price movements
        for i in range(days):
            if i == 0:
                price = base_price
            else:
                # Add trend, seasonality, and volatility
                trend = 0.0003  # Small daily trend
                seasonal = np.sin(2 * np.pi * i / 365) * 0.001  # Seasonal effect
                volatility = np.random.normal(0, 0.015)  # 1.5% daily volatility
                
                # Random walk with drift
                daily_return = trend + seasonal + volatility
                price = prices[i-1] * (1 + daily_return)
                
                # Ensure reasonable bounds
                price = max(price, base_price * 0.7)  # Don't go below 30% of base
                price = min(price, base_price * 1.8)  # Don't go above 80% gain
            
            prices.append(price)
            volumes.append(np.random.lognormal(8, 0.3))  # Realistic volume
        
        # Create OHLC data
        df = pd.DataFrame(index=dates)
        df['close'] = prices
        df['open'] = [p * (1 + np.random.normal(0, 0.005)) for p in prices]
        df['high'] = [max(o, c) * (1 + abs(np.random.normal(0, 0.008))) 
                      for o, c in zip(df['open'], df['close'])]
        df['low'] = [min(o, c) * (1 - abs(np.random.normal(0, 0.008))) 
                     for o, c in zip(df['open'], df['close'])]
        df['volume'] = volumes
        
        return df

class OptimizedStrategy1_TrendMomentum:
    """Trend + Momentum Combined Strategy"""
    
    def generate_signals(self, df):
        df = df.copy()
        
        # Multiple EMAs
        df['ema_8'] = df['close'].ewm(span=8).mean()
        df['ema_21'] = df['close'].ewm(span=21).mean()
        df['ema_55'] = df['close'].ewm(span=55).mean()
        
        # RSI
        delta = df['close'].diff()
        gain = (delta.where(delta > 0, 0)).rolling(window=14).mean()
        loss = (-delta.where(delta < 0, 0)).rolling(window=14).mean()
        rs = gain / loss
        df['rsi'] = 100 - (100 / (1 + rs))
        
        # MACD
        exp1 = df['close'].ewm(span=12).mean()
        exp2 = df['close'].ewm(span=26).mean()
        df['macd'] = exp1 - exp2
        df['macd_signal'] = df['macd'].ewm(span=9).mean()
        
        # Volume trend
        df['volume_sma'] = df['volume'].rolling(window=20).mean()
        df['volume_ratio'] = df['volume'] / df['volume_sma']
        
        df['signal'] = 0
        
        # Strong long signals
        long_condition = (
            (df['ema_8'] > df['ema_21']) & (df['ema_21'] > df['ema_55']) &  # Trend alignment
            (df['macd'] > df['macd_signal']) &  # MACD bullish
            (df['rsi'] > 45) & (df['rsi'] < 75) &  # RSI in good range
            (df['volume_ratio'] > 1.2) &  # Volume confirmation
            (df['close'] > df['ema_8'])  # Price above short EMA
        )
        
        # Strong short signals
        short_condition = (
            (df['ema_8'] < df['ema_21']) & (df['ema_21'] < df['ema_55']) &  # Trend alignment
            (df['macd'] < df['macd_signal']) &  # MACD bearish
            (df['rsi'] > 25) & (df['rsi'] < 55) &  # RSI in good range
            (df['volume_ratio'] > 1.2) &  # Volume confirmation
            (df['close'] < df['ema_8'])  # Price below short EMA
        )
        
        df.loc[long_condition, 'signal'] = 1
        df.loc[short_condition, 'signal'] = -1
        
        return df

class OptimizedStrategy2_BreakoutReversion:
    """Smart Breakout with Mean Reversion Filter"""
    
    def generate_signals(self, df):
        df = df.copy()
        
        # Bollinger Bands
        df['bb_middle'] = df['close'].rolling(window=20).mean()
        bb_std = df['close'].rolling(window=20).std()
        df['bb_upper'] = df['bb_middle'] + (bb_std * 2)
        df['bb_lower'] = df['bb_middle'] - (bb_std * 2)
        df['bb_width'] = (df['bb_upper'] - df['bb_lower']) / df['bb_middle']
        
        # Support/Resistance
        df['resistance'] = df['high'].rolling(window=15).max()
        df['support'] = df['low'].rolling(window=15).min()
        
        # ATR for volatility
        high_low = df['high'] - df['low']
        high_close = np.abs(df['high'] - df['close'].shift())
        low_close = np.abs(df['low'] - df['close'].shift())
        ranges = pd.concat([high_low, high_close, low_close], axis=1)
        true_range = ranges.max(axis=1)
        df['atr'] = true_range.rolling(window=14).mean()
        
        df['signal'] = 0
        
        # Breakout long signals
        long_breakout = (
            (df['close'] > df['resistance'].shift(1)) &  # Price breaks resistance
            (df['bb_width'] > 0.04) &  # Sufficient volatility
            (df['volume'] > df['volume'].rolling(20).mean() * 1.5) &  # Volume spike
            (df['close'] > df['bb_middle'])  # Above middle band
        )
        
        # Mean reversion long signals
        long_reversion = (
            (df['close'] < df['bb_lower']) &  # Below lower band
            (df['bb_width'] < 0.06) &  # Not too volatile
            (df['close'] > df['support'])  # Above support
        )
        
        # Breakout short signals
        short_breakout = (
            (df['close'] < df['support'].shift(1)) &  # Price breaks support
            (df['bb_width'] > 0.04) &  # Sufficient volatility
            (df['volume'] > df['volume'].rolling(20).mean() * 1.5) &  # Volume spike
            (df['close'] < df['bb_middle'])  # Below middle band
        )
        
        # Mean reversion short signals
        short_reversion = (
            (df['close'] > df['bb_upper']) &  # Above upper band
            (df['bb_width'] < 0.06) &  # Not too volatile
            (df['close'] < df['resistance'])  # Below resistance
        )
        
        df.loc[long_breakout | long_reversion, 'signal'] = 1
        df.loc[short_breakout | short_reversion, 'signal'] = -1
        
        return df

class OptimizedStrategy3_ScalpingMomentum:
    """High-Frequency Scalping Strategy"""
    
    def generate_signals(self, df):
        df = df.copy()
        
        # Fast indicators
        df['ema_5'] = df['close'].ewm(span=5).mean()
        df['ema_13'] = df['close'].ewm(span=13).mean()
        
        # Stochastic
        low_min = df['low'].rolling(window=8).min()
        high_max = df['high'].rolling(window=8).max()
        df['stoch_k'] = 100 * (df['close'] - low_min) / (high_max - low_min)
        df['stoch_d'] = df['stoch_k'].rolling(window=3).mean()
        
        # Williams %R
        df['williams_r'] = -100 * (high_max - df['close']) / (high_max - low_min)
        
        # Price velocity
        df['velocity'] = df['close'].diff(3)  # 3-period momentum
        df['acceleration'] = df['velocity'].diff()
        
        df['signal'] = 0
        
        # Quick long signals
        long_condition = (
            (df['ema_5'] > df['ema_13']) &  # Fast trend up
            (df['stoch_k'] > df['stoch_d']) &  # Stoch bullish crossover
            (df['stoch_k'] > 20) & (df['stoch_k'] < 80) &  # Not extreme
            (df['williams_r'] > -80) & (df['williams_r'] < -20) &  # Good range
            (df['velocity'] > 0) &  # Positive momentum
            (df['acceleration'] >= 0)  # Accelerating or stable
        )
        
        # Quick short signals
        short_condition = (
            (df['ema_5'] < df['ema_13']) &  # Fast trend down
            (df['stoch_k'] < df['stoch_d']) &  # Stoch bearish crossover
            (df['stoch_k'] > 20) & (df['stoch_k'] < 80) &  # Not extreme
            (df['williams_r'] > -80) & (df['williams_r'] < -20) &  # Good range
            (df['velocity'] < 0) &  # Negative momentum
            (df['acceleration'] <= 0)  # Decelerating or stable
        )
        
        df.loc[long_condition, 'signal'] = 1
        df.loc[short_condition, 'signal'] = -1
        
        return df

class OptimizedStrategy4_VolumePrice:
    """Volume-Price Analysis Strategy"""
    
    def generate_signals(self, df):
        df = df.copy()
        
        # Volume analysis
        df['volume_sma_10'] = df['volume'].rolling(window=10).mean()
        df['volume_sma_30'] = df['volume'].rolling(window=30).mean()
        df['volume_ratio'] = df['volume'] / df['volume_sma_30']
        
        # Price-Volume relationship
        df['price_change'] = df['close'].pct_change()
        df['pv_trend'] = (df['price_change'] * df['volume']).rolling(window=5).sum()
        
        # On Balance Volume
        df['obv'] = (np.sign(df['close'].diff()) * df['volume']).fillna(0).cumsum()
        df['obv_sma'] = df['obv'].rolling(window=10).mean()
        
        # VWAP approximation
        df['vwap'] = (df['close'] * df['volume']).rolling(window=20).sum() / df['volume'].rolling(window=20).sum()
        
        df['signal'] = 0
        
        # Volume-confirmed long signals
        long_condition = (
            (df['volume_ratio'] > 1.5) &  # High volume
            (df['pv_trend'] > 0) &  # Price-volume trend positive
            (df['obv'] > df['obv_sma']) &  # OBV trending up
            (df['close'] > df['vwap']) &  # Price above VWAP
            (df['volume_sma_10'] > df['volume_sma_30'])  # Volume trending up
        )
        
        # Volume-confirmed short signals
        short_condition = (
            (df['volume_ratio'] > 1.5) &  # High volume
            (df['pv_trend'] < 0) &  # Price-volume trend negative
            (df['obv'] < df['obv_sma']) &  # OBV trending down
            (df['close'] < df['vwap']) &  # Price below VWAP
            (df['volume_sma_10'] > df['volume_sma_30'])  # Volume trending up
        )
        
        df.loc[long_condition, 'signal'] = 1
        df.loc[short_condition, 'signal'] = -1
        
        return df

class OptimizedStrategy5_MultiSignal:
    """Combined Multi-Signal Strategy"""
    
    def generate_signals(self, df):
        df = df.copy()
        
        # Trend indicators
        df['sma_20'] = df['close'].rolling(window=20).mean()
        df['ema_12'] = df['close'].ewm(span=12).mean()
        df['ema_26'] = df['close'].ewm(span=26).mean()
        
        # Oscillators
        delta = df['close'].diff()
        gain = (delta.where(delta > 0, 0)).rolling(window=14).mean()
        loss = (-delta.where(delta < 0, 0)).rolling(window=14).mean()
        df['rsi'] = 100 - (100 / (1 + gain / loss))
        
        # CCI
        tp = (df['high'] + df['low'] + df['close']) / 3
        sma_tp = tp.rolling(window=14).mean()
        mad = tp.rolling(window=14).apply(lambda x: np.mean(np.abs(x - x.mean())))
        df['cci'] = (tp - sma_tp) / (0.015 * mad)
        
        # MACD
        df['macd'] = df['ema_12'] - df['ema_26']
        df['macd_signal'] = df['macd'].ewm(span=9).mean()
        df['macd_histogram'] = df['macd'] - df['macd_signal']
        
        # Signal scoring system
        df['long_score'] = 0
        df['short_score'] = 0
        
        # Trend scores
        df.loc[df['close'] > df['sma_20'], 'long_score'] += 1
        df.loc[df['close'] < df['sma_20'], 'short_score'] += 1
        
        df.loc[df['ema_12'] > df['ema_26'], 'long_score'] += 1
        df.loc[df['ema_12'] < df['ema_26'], 'short_score'] += 1
        
        # Oscillator scores
        df.loc[(df['rsi'] > 30) & (df['rsi'] < 70), 'long_score'] += 1
        df.loc[(df['rsi'] > 30) & (df['rsi'] < 70), 'short_score'] += 1
        
        df.loc[(df['cci'] > -100) & (df['cci'] < 100), 'long_score'] += 1
        df.loc[(df['cci'] > -100) & (df['cci'] < 100), 'short_score'] += 1
        
        # MACD scores
        df.loc[df['macd'] > df['macd_signal'], 'long_score'] += 1
        df.loc[df['macd'] < df['macd_signal'], 'short_score'] += 1
        
        df.loc[df['macd_histogram'] > 0, 'long_score'] += 1
        df.loc[df['macd_histogram'] < 0, 'short_score'] += 1
        
        df['signal'] = 0
        
        # Require at least 4 out of 6 indicators to agree
        df.loc[df['long_score'] >= 4, 'signal'] = 1
        df.loc[df['short_score'] >= 4, 'signal'] = -1
        
        return df

class EnhancedBacktestEngine:
    def __init__(self, initial_balance=100):
        self.initial_balance = initial_balance
        self.risk_manager = AggressiveRiskManager()
        
    def backtest_strategy(self, df, strategy_name):
        df = df.copy()
        balance = self.initial_balance
        trades = []
        equity_curve = [balance]
        
        position = 0  # Current position size (0 = no position)
        entry_price = 0
        stop_loss = 0
        take_profit = 0
        entry_date = None
        
        for i, (date, row) in enumerate(df.iterrows()):
            current_price = row['close']
            
            # Check if we need to close position
            if position != 0:
                close_position = False
                exit_reason = ""
                
                if position > 0:  # Long position
                    if current_price <= stop_loss:
                        close_position = True
                        exit_reason = "Stop Loss"
                    elif current_price >= take_profit:
                        close_position = True
                        exit_reason = "Take Profit"
                elif position < 0:  # Short position
                    if current_price >= stop_loss:
                        close_position = True
                        exit_reason = "Stop Loss"
                    elif current_price <= take_profit:
                        close_position = True
                        exit_reason = "Take Profit"
                
                if close_position:
                    # Calculate P&L
                    if position > 0:
                        pnl = position * (current_price - entry_price)
                    else:
                        pnl = abs(position) * (entry_price - current_price)
                    
                    balance += pnl
                    
                    trades.append({
                        'entry_date': entry_date,
                        'exit_date': date,
                        'entry_price': entry_price,
                        'exit_price': current_price,
                        'position_size': abs(position),
                        'pnl': pnl,
                        'balance': balance,
                        'type': 'Long' if position > 0 else 'Short',
                        'exit_reason': exit_reason
                    })
                    
                    position = 0
            
            # Check for new entry signals
            if position == 0 and row['signal'] != 0 and balance > 20:  # Need at least $20 to trade
                entry_price = current_price
                entry_date = date
                position_size = self.risk_manager.calculate_position_size(balance, entry_price)
                
                if row['signal'] == 1:  # Long
                    stop_loss = entry_price * 0.98  # 2% stop loss
                    take_profit = entry_price * 1.06  # 6% take profit (3:1 RR)
                    position = position_size / entry_price
                    
                elif row['signal'] == -1:  # Short
                    stop_loss = entry_price * 1.02  # 2% stop loss
                    take_profit = entry_price * 0.94  # 6% take profit (3:1 RR)
                    position = -(position_size / entry_price)
            
            equity_curve.append(balance)
        
        # Close final position if exists
        if position != 0:
            current_price = df.iloc[-1]['close']
            if position > 0:
                pnl = position * (current_price - entry_price)
            else:
                pnl = abs(position) * (entry_price - current_price)
            
            balance += pnl
            trades.append({
                'entry_date': entry_date,
                'exit_date': df.index[-1],
                'entry_price': entry_price,
                'exit_price': current_price,
                'position_size': abs(position),
                'pnl': pnl,
                'balance': balance,
                'type': 'Long' if position > 0 else 'Short',
                'exit_reason': 'End of Period'
            })
        
        return {
            'final_balance': balance,
            'trades': trades,
            'equity_curve': equity_curve,
            'strategy_name': strategy_name
        }
    
    def calculate_metrics(self, result):
        trades = result['trades']
        if not trades:
            return {'total_trades': 0, 'strategy_name': result['strategy_name']}
        
        trades_df = pd.DataFrame(trades)
        
        # Basic metrics
        total_return = (result['final_balance'] / self.initial_balance - 1) * 100
        winning_trades = len(trades_df[trades_df['pnl'] > 0])
        losing_trades = len(trades_df[trades_df['pnl'] <= 0])
        win_rate = (winning_trades / len(trades)) * 100
        
        # Profit metrics
        gross_profit = trades_df[trades_df['pnl'] > 0]['pnl'].sum()
        gross_loss = abs(trades_df[trades_df['pnl'] <= 0]['pnl'].sum())
        profit_factor = gross_profit / gross_loss if gross_loss > 0 else float('inf')
        
        # Average trades
        avg_win = trades_df[trades_df['pnl'] > 0]['pnl'].mean() if winning_trades > 0 else 0
        avg_loss = trades_df[trades_df['pnl'] <= 0]['pnl'].mean() if losing_trades > 0 else 0
        
        # Drawdown calculation
        equity_curve = result['equity_curve']
        peak = self.initial_balance
        max_drawdown = 0
        
        for equity in equity_curve:
            if equity > peak:
                peak = equity
            drawdown = (peak - equity) / peak * 100
            max_drawdown = max(max_drawdown, drawdown)
        
        # Risk-Reward ratio
        risk_reward = abs(avg_win / avg_loss) if avg_loss != 0 else 0
        
        return {
            'strategy_name': result['strategy_name'],
            'final_balance': result['final_balance'],
            'total_return': total_return,
            'total_trades': len(trades),
            'winning_trades': winning_trades,
            'losing_trades': losing_trades,
            'win_rate': win_rate,
            'gross_profit': gross_profit,
            'gross_loss': gross_loss,
            'profit_factor': profit_factor,
            'avg_win': avg_win,
            'avg_loss': avg_loss,
            'max_drawdown': max_drawdown,
            'risk_reward_ratio': risk_reward
        }

def main():
    print("🚀 ALTIN TRADİNG STRATEJİLERİ - 3RR SİSTEMİ")
    print("💰 Başlangıç Sermaye: $100")
    print("🎯 Risk per Trade: 5% (Agresif Yaklaşım)")
    print("📊 Hedef Risk-Reward: 3:1")
    print("=" * 60)
    
    # Generate realistic data
    data_gen = RealisticGoldData()
    gold_data = data_gen.generate_data(365)
    
    print(f"📊 Altın verisi: {gold_data['close'].iloc[0]:.2f} → {gold_data['close'].iloc[-1]:.2f}")
    print(f"📈 Ham getiri: {((gold_data['close'].iloc[-1]/gold_data['close'].iloc[0])-1)*100:.1f}%")
    
    # Initialize strategies
    strategies = {
        "🚀 Trend-Momentum": OptimizedStrategy1_TrendMomentum(),
        "💥 Breakout-Reversion": OptimizedStrategy2_BreakoutReversion(),
        "⚡ Scalping-Momentum": OptimizedStrategy3_ScalpingMomentum(),
        "📊 Volume-Price": OptimizedStrategy4_VolumePrice(),
        "🎯 Multi-Signal": OptimizedStrategy5_MultiSignal()
    }
    
    backtest_engine = EnhancedBacktestEngine(100)
    results = []
    
    print(f"\n🔄 5 Strateji Test Ediliyor...")
    print("-" * 60)
    
    for name, strategy in strategies.items():
        print(f"⏳ {name} analiz ediliyor...")
        
        signals_df = strategy.generate_signals(gold_data)
        result = backtest_engine.backtest_strategy(signals_df, name)
        metrics = backtest_engine.calculate_metrics(result)
        results.append(metrics)
    
    # Sort by total return
    results = [r for r in results if r.get('total_trades', 0) > 0]
    results.sort(key=lambda x: x.get('total_return', -999), reverse=True)
    
    print(f"\n🏆 PERFORMANS SIRALAMASI")
    print("=" * 60)
    
    for i, result in enumerate(results, 1):
        print(f"\n🥇 {i}. {result['strategy_name']}")
        print(f"💵 Final Balance: ${result['final_balance']:.2f}")
        print(f"📈 Total Return: {result['total_return']:.1f}%")
        print(f"🎯 Trades: {result['total_trades']} | Win Rate: {result['win_rate']:.1f}%")
        print(f"💰 Avg Win: ${result['avg_win']:.2f} | Avg Loss: ${result['avg_loss']:.2f}")
        print(f"⚡ Profit Factor: {result['profit_factor']:.2f}")
        print(f"🛡️ Max Drawdown: {result['max_drawdown']:.1f}%")
        print(f"🎯 R:R Ratio: {result['risk_reward_ratio']:.2f}")
        
        # Performance rating
        score = 0
        if result['total_return'] > 20: score += 2
        elif result['total_return'] > 10: score += 1
        
        if result['win_rate'] > 60: score += 2
        elif result['win_rate'] > 50: score += 1
        
        if result['profit_factor'] > 2: score += 2
        elif result['profit_factor'] > 1.5: score += 1
        
        if result['max_drawdown'] < 10: score += 1
        if result['risk_reward_ratio'] > 2: score += 1
        
        rating = "⭐" * min(score, 5)
        print(f"🌟 Rating: {rating} ({score}/8)")
        print("-" * 40)
    
    if results:
        best = results[0]
        print(f"\n🏅 EN BAŞARILI STRATEJİ: {best['strategy_name']}")
        print("=" * 60)
        print(f"🚀 Getiri: {best['total_return']:.1f}% (${best['final_balance']:.2f})")
        print(f"📊 İşlemler: {best['total_trades']} - Başarı: %{best['win_rate']:.1f}")
        print(f"💎 Profit Factor: {best['profit_factor']:.2f}")
        print(f"🎯 Risk-Reward: {best['risk_reward_ratio']:.2f}")
        
        print(f"\n💡 YATIRIM TAVSİYESİ")
        print("=" * 60)
        
        if best['total_return'] > 30:
            print("🚀 Mükemmel performans! Bu stratejiyi uygulayabilirsiniz.")
        elif best['total_return'] > 15:
            print("✅ İyi performans! Canlı hesapta test etmeye değer.")
        elif best['total_return'] > 5:
            print("⚠️ Orta performans. Parametreleri optimize edebilirsiniz.")
        else:
            print("❌ Düşük performans. Strateji revizyona ihtiyaç duyuyor.")
        
        print(f"\n📋 RİSK UYARILARI")
        print("-" * 30)
        print("• Her işlemde maksimum %5 risk alınmaktadır")
        print("• Geçmiş performans gelecek garantisi değildir")
        print("• Canlı piyasada slippage ve spread maliyetleri olabilir")
        print("• Stop-loss emirlerini mutlaka kullanın")

if __name__ == "__main__":
    main()