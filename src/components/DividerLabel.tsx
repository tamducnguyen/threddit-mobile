import { StyleSheet, Text, View } from 'react-native';
import { useAppLanguage } from '../i18n';
import { COLORS } from '../theme';

export function DividerLabel() {
  const { t } = useAppLanguage();
  return (
    <View style={styles.row}>
      <View style={styles.line} />
      <Text style={styles.text}>{t('common_or')}</Text>
      <View style={styles.line} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 16,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: '#1E293B',
  },
  text: {
    color: COLORS.faint,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
});
