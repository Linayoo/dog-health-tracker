import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api, HealthLog } from '../api/client';
import type { RootStackParamList } from '../../App';

type Props = NativeStackScreenProps<RootStackParamList, 'DogDetail'>;

export default function DogDetailScreen({ navigation, route }: Props) {
  const { dogId } = route.params;
  const [logs, setLogs] = useState<HealthLog[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.listLogs(dogId, 365);
      setLogs(data);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  }, [dogId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={logs}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No logs yet</Text>
            <Text style={styles.emptySubtext}>
              Tap the + button to add your first health log
            </Text>
          </View>
        }
        renderItem={({ item }) => <LogCard log={item} />}
      />
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('AddLog', { dogId })}
      >
        <Text style={styles.fabText}>+ Log Today</Text>
      </TouchableOpacity>
    </View>
  );
}

function LogCard({ log }: { log: HealthLog }) {
  const date = new Date(log.logged_at);
  const dateStr = date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  return (
    <View style={styles.card}>
      <Text style={styles.date}>{dateStr}</Text>

      {log.stool_consistency_score !== undefined && log.stool_consistency_score !== null && (
        <View style={styles.row}>
          <Text style={styles.label}>Stool: </Text>
          <Text style={styles.value}>
            Score {log.stool_consistency_score}/7
            {log.stool_color ? ` • ${log.stool_color}` : ''}
            {log.stool_confidence ? ` • ${Math.round(log.stool_confidence * 100)}% conf.` : ''}
          </Text>
        </View>
      )}

      {log.foods && log.foods.length > 0 && (
        <View style={styles.row}>
          <Text style={styles.label}>Food: </Text>
          <Text style={styles.value}>
            {log.foods.map((f) => f.name).join(', ')}
          </Text>
        </View>
      )}

      {log.weather_summary && (
        <View style={styles.row}>
          <Text style={styles.label}>Weather: </Text>
          <Text style={styles.value}>
            {log.weather_summary}
            {log.temperature_c !== undefined && log.temperature_c !== null
              ? ` • ${log.temperature_c}°C`
              : ''}
          </Text>
        </View>
      )}

      {(log.pollen_grass || log.pollen_tree || log.pollen_weed) && (
        <View style={styles.row}>
          <Text style={styles.label}>Pollen: </Text>
          <Text style={styles.value}>
            {log.pollen_grass !== undefined && log.pollen_grass !== null
              ? `Grass ${log.pollen_grass}`
              : ''}
            {log.pollen_tree !== undefined && log.pollen_tree !== null
              ? ` • Tree ${log.pollen_tree}`
              : ''}
          </Text>
        </View>
      )}

      {log.notes && <Text style={styles.notes}>{log.notes}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f7f7f9' },
  card: {
    backgroundColor: '#fff',
    padding: 16,
    margin: 8,
    marginHorizontal: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  date: { fontSize: 16, fontWeight: '600', marginBottom: 8 },
  row: { flexDirection: 'row', marginBottom: 4 },
  label: { fontSize: 14, color: '#666', fontWeight: '500' },
  value: { fontSize: 14, color: '#222', flex: 1 },
  notes: {
    fontSize: 14,
    color: '#555',
    fontStyle: 'italic',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  empty: { padding: 40, alignItems: 'center' },
  emptyText: { fontSize: 18, fontWeight: '500', marginBottom: 4 },
  emptySubtext: { color: '#888', textAlign: 'center' },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    backgroundColor: '#4a6cf7',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 28,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  fabText: { color: '#fff', fontWeight: '600', fontSize: 16 },
});
