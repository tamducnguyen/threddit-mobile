import { Pressable, StyleSheet, Text } from 'react-native';
import GoogleIcon from '../../assets/icons/google-icon.svg';
import { COLORS } from '../theme';

export function GoogleButton({ label }: { label: string }) {
  return (
    <Pressable style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}>
      <GoogleIcon height={20} width={20} />
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    backgroundColor: 'rgba(24, 32, 48, 0.9)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  buttonPressed: {
    opacity: 0.88,
  },
  text: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '500',
  },
});
