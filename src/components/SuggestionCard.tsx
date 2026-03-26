import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../theme';

type SuggestionCardProps = {
  accent: boolean;
  fill: string;
  initials: string;
  online?: boolean;
  username: string;
  verified?: boolean;
};

export function SuggestionCard({ accent, fill, initials, online, username, verified }: SuggestionCardProps) {
  return (
    <View style={styles.card}>
      <View style={[styles.avatarBorder, accent && styles.avatarBorderAccent]}>
        <View style={[styles.avatarCore, { backgroundColor: fill }]}>
          <Text style={styles.avatarInitials}>{initials}</Text>
        </View>
        {online ? <View style={styles.onlineDot} /> : null}
        {verified ? (
          <View style={styles.verifiedDot}>
            <Ionicons color={COLORS.white} name="checkmark" size={10} />
          </View>
        ) : null}
      </View>
      <Text numberOfLines={1} style={styles.label}>
        {username}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 64,
    alignItems: 'center',
    gap: 8,
  },
  avatarBorder: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: COLORS.border,
    padding: 4,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  avatarBorderAccent: {
    borderColor: 'rgba(59, 130, 246, 0.6)',
  },
  avatarCore: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    color: COLORS.page,
    fontSize: 16,
    fontWeight: '800',
  },
  label: {
    color: COLORS.text,
    fontSize: 11,
    maxWidth: 78,
  },
  onlineDot: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.success,
    borderWidth: 2,
    borderColor: COLORS.page,
  },
  verifiedDot: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.primary,
    borderWidth: 2,
    borderColor: COLORS.page,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
