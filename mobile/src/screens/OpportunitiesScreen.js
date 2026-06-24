import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import StockCard from '../components/StockCard';
import { stockService } from '../services/api';

export default function OpportunitiesScreen({ navigation }) {
  const [stocks, setStocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await stockService.getTopOpportunities();
        setStocks(res.data.stocks);
      } catch {
        setError('Veriler yüklenemedi');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#7C4DFF" />
        <Text style={styles.loadingText}>En iyi fırsatlar hesaplanıyor...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>← Geri</Text>
        </TouchableOpacity>
        <Text style={styles.title}>🔥 En İyi Fırsatlar</Text>
        <View style={{ width: 50 }} />
      </View>

      <Text style={styles.subtitle}>
        BIST30 içinde en güçlü al sinyali veren 5 hisse
      </Text>

      {error ? (
        <View style={styles.center}>
          <Text style={{ color: '#FF5252' }}>{error}</Text>
        </View>
      ) : (
        <FlatList
          data={stocks}
          keyExtractor={item => item.symbol}
          renderItem={({ item, index }) => (
            <View>
              <Text style={styles.rank}>#{index + 1}</Text>
              <StockCard
                stock={item}
                onPress={stock => navigation.navigate('Detail', { stock })}
              />
            </View>
          )}
          contentContainerStyle={{ paddingBottom: 40 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0D1A' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    paddingTop: 50,
  },
  backBtn: { padding: 4 },
  backText: { color: '#7C4DFF', fontSize: 16 },
  title: { color: '#FFF', fontSize: 20, fontWeight: 'bold' },
  subtitle: { color: '#666', fontSize: 13, textAlign: 'center', marginBottom: 16, paddingHorizontal: 16 },
  loadingText: { color: '#FFF', marginTop: 12 },
  rank: { color: '#7C4DFF', fontSize: 22, fontWeight: 'bold', marginLeft: 24, marginTop: 4 },
});
