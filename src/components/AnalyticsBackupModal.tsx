import React, { useEffect, useState, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import {
  AnalyticsDashboardData,
  getAnalyticsDashboard,
  MIN_TOPIC_ATTEMPTS_FOR_RECOMMENDATION,
} from '../database/analyticsRepo';
import { exportAndShareBackupFile, pickAndRestoreBackupFile } from '../services/backupService';
import { runBackupRestoreWithSync } from '../utils/backupRestoreFlow';

interface AnalyticsBackupModalProps {
  visible: boolean;
  scope: 'domain' | 'communication';
  onClose: () => void;
  onPracticeTopic: (topic: string) => void;
  onBackupRestored?: () => void | Promise<void>;
}

export function AnalyticsBackupModal({
  visible,
  scope,
  onClose,
  onPracticeTopic,
  onBackupRestored,
}: AnalyticsBackupModalProps) {
  const [data, setData] = useState<AnalyticsDashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAnalyticsDashboard(scope);
      setData(res);
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không thể tải dữ liệu thống kê.');
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    if (visible) {
      loadData();
    }
  }, [visible, loadData]);

  const handleExport = async () => {
    setBackupBusy(true);
    try {
      const res = await exportAndShareBackupFile();
      Alert.alert('Sao lưu dữ liệu', res.message);
    } catch (e: any) {
      Alert.alert('Lỗi xuất sao lưu', e?.message || 'Không thể tạo tệp sao lưu.');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleRestore = async () => {
    setBackupBusy(true);
    try {
      await runBackupRestoreWithSync({
        pickAndRestore: pickAndRestoreBackupFile,
        loadData,
        onBackupRestored,
        onSuccess: (s) => {
          Alert.alert(
            'Khôi phục thành công',
            `Đã thêm: ${s.inserted} | Cập nhật cài đặt: ${s.overwrittenSettings} | Bỏ qua trùng lặp: ${s.skippedDuplicate} | Giữ tiến độ FSRS hiện tại: ${s.preservedConflict} | Bỏ qua mồ côi: ${s.skippedOrphan}`
          );
        },
      });
    } catch (e: any) {
      Alert.alert('Từ chối tệp sao lưu', e?.message || 'Bản sao lưu không hợp lệ hoặc bị hỏng.');
    } finally {
      setBackupBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Feather name="bar-chart-2" size={18} color="#6366F1" />
              <Text style={styles.title}>
                {`Thống kê & Sao lưu (${scope === 'communication' ? 'Giao tiếp' : 'Chuyên ngành'})`}
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10}>
              <Feather name="x" size={20} color="#64748B" />
            </Pressable>
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color="#6366F1" />
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} style={styles.body}>
              {data && (
                <>
                  {/* 1. Totals (truthful labels: Not due vs Due, never fabricated Mastery) */}
                  <View style={styles.statsRow}>
                    <View style={styles.statCard}>
                      <Text style={styles.statValue}>{data.totals.total}</Text>
                      <Text style={styles.statLabel}>Tổng mục</Text>
                    </View>
                    <View style={styles.statCard}>
                      <Text style={[styles.statValue, { color: '#EF4444' }]}>{data.totals.due}</Text>
                      <Text style={styles.statLabel}>Đến hạn ôn</Text>
                    </View>
                    <View style={styles.statCard}>
                      <Text style={[styles.statValue, { color: '#10B981' }]}>{data.totals.notDue}</Text>
                      <Text style={styles.statLabel}>Chưa đến hạn</Text>
                    </View>
                  </View>

                  {/* 2. 7-day & 30-day activity (separate attemptCount & activeDays) */}
                  <View style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>Hoạt động luyện tập</Text>
                    <Text style={styles.sectionText}>
                      {`7 ngày qua: ${data.activity7d.attemptCount} lượt làm · ${data.activity7d.activeDays} ngày có học`}
                    </Text>
                    <Text style={styles.sectionText}>
                      {`30 ngày qua: ${data.activity30d.attemptCount} lượt làm · ${data.activity30d.activeDays} ngày có học`}
                    </Text>
                  </View>

                  {/* 3. Rule-based Recommendation + One-Tap Practice CTA */}
                  <View style={styles.recommendCard}>
                    <Text style={styles.sectionTitle}>Đề xuất luyện tập</Text>
                    <Text style={styles.recommendText}>{data.recommendation.reason}</Text>
                    {data.recommendation.topic && (
                      <Pressable
                        style={styles.practiceBtn}
                        onPress={() => {
                          onClose();
                          onPracticeTopic(data.recommendation.topic!);
                        }}
                      >
                        <Feather name="play" size={14} color="#FFFFFF" />
                        <Text style={styles.practiceBtnText}>
                          {data.recommendation.kind === 'weakest_topic'
                            ? `Luyện chủ đề yếu nhất (${data.recommendation.topic})`
                            : `Luyện chủ đề (${data.recommendation.topic})`}
                        </Text>
                      </Pressable>
                    )}
                    <Text style={styles.hintText}>
                      {`Ngưỡng xác định chủ đề yếu: ≥ ${MIN_TOPIC_ATTEMPTS_FOR_RECOMMENDATION} lượt làm có lỗi sai.`}
                    </Text>
                  </View>

                  {/* 4. Topic Progress */}
                  <View style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>Tiến độ theo chủ đề</Text>
                    {data.topicProgress.length === 0 ? (
                      <Text style={styles.emptyText}>Chưa có dữ liệu chủ đề.</Text>
                    ) : (
                      data.topicProgress.map((tp) => (
                        <View key={tp.topic} style={styles.rowItem}>
                          <Text style={styles.rowPrimary}>{tp.topic}</Text>
                          <Text style={styles.rowSecondary}>
                            {`${tp.vocabCount} từ · ${tp.dueCount} đến hạn · ${
                              tp.accuracyPct !== null ? `${tp.accuracyPct}% (${tp.attempts} lượt)` : 'Chưa có lượt làm'
                            }`}
                          </Text>
                        </View>
                      ))
                    )}
                  </View>

                  {/* 5. Frequently Missed Words */}
                  <View style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>Từ hay sai gần đây</Text>
                    {data.frequentlyMissed.length === 0 ? (
                      <Text style={styles.emptyText}>Chưa ghi nhận lỗi sai nào.</Text>
                    ) : (
                      data.frequentlyMissed.map((mw) => (
                        <View key={mw.vocabId} style={styles.rowItem}>
                          <Text style={styles.rowPrimary}>{`${mw.twTraditional} (${mw.pinyin})`}</Text>
                          <Text style={styles.rowSecondary}>
                            {`Sai ${mw.missedCount} lần · FSRS lapses: ${mw.fsrsLapses} · ${mw.topic}`}
                          </Text>
                        </View>
                      ))
                    )}
                  </View>
                </>
              )}

              {/* 6. Secure JSON Backup & Restore */}
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Sao lưu & Khôi phục JSON</Text>
                <Text style={styles.hintText}>
                  Tệp sao lưu dùng mã SHA-256 kiểm toàn vẹn (không phải mã hóa), không bao gồm API key, Bearer token, cache hay tệp ghi âm cục bộ.
                </Text>
                <View style={styles.backupActions}>
                  <Pressable
                    style={[styles.backupBtn, backupBusy && styles.btnDisabled]}
                    onPress={handleExport}
                    disabled={backupBusy}
                  >
                    <Feather name="download" size={14} color="#FFFFFF" />
                    <Text style={styles.backupBtnText}>Xuất sao lưu</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.restoreBtn, backupBusy && styles.btnDisabled]}
                    onPress={handleRestore}
                    disabled={backupBusy}
                  >
                    <Feather name="upload" size={14} color="#4338CA" />
                    <Text style={styles.restoreBtnText}>Khôi phục JSON</Text>
                  </Pressable>
                </View>
              </View>
              <View style={{ height: 24 }} />
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, maxHeight: '90%' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  loadingBox: { padding: 40, alignItems: 'center' },
  body: { marginTop: 12 },
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  statCard: { flex: 1, backgroundColor: '#F8FAFC', borderRadius: 12, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: '#E2E8F0' },
  statValue: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  statLabel: { fontSize: 11, fontWeight: '700', color: '#64748B', marginTop: 2 },
  sectionCard: { backgroundColor: '#F8FAFC', borderRadius: 14, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: '#E2E8F0' },
  recommendCard: { backgroundColor: '#EEF2FF', borderRadius: 14, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: '#C7D2FE' },
  sectionTitle: { fontSize: 13.5, fontWeight: '800', color: '#0F172A', marginBottom: 6 },
  sectionText: { fontSize: 12.5, color: '#334155', marginBottom: 3 },
  recommendText: { fontSize: 12.5, color: '#312E81', lineHeight: 18, marginBottom: 8 },
  practiceBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#6366F1', borderRadius: 10, paddingVertical: 10, marginBottom: 6 },
  practiceBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  hintText: { fontSize: 11.5, color: '#64748B', lineHeight: 16 },
  emptyText: { fontSize: 12, color: '#94A3B8' },
  rowItem: { paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  rowPrimary: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  rowSecondary: { fontSize: 11.5, color: '#475569', marginTop: 2 },
  backupActions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  backupBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#6366F1', borderRadius: 10, paddingVertical: 10 },
  backupBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  restoreBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#EEF2FF', borderRadius: 10, paddingVertical: 10, borderWidth: 1, borderColor: '#C7D2FE' },
  restoreBtnText: { color: '#4338CA', fontSize: 13, fontWeight: '700' },
  btnDisabled: { opacity: 0.5 },
});
