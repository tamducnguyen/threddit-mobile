import type { ComponentProps } from 'react';
import { Feather, Ionicons, MaterialIcons } from '@expo/vector-icons';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { COLORS } from '../theme';

type ProfileFieldProps = {
  icon?: string;
  iconLibrary?: 'ionicons' | 'feather' | 'material';
  label: string;
  value: string;
  onChangeText?: (value: string) => void;
};

export function ProfileField({ icon, iconLibrary = 'ionicons', label, value, onChangeText }: ProfileFieldProps) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.shell}>
        <TextInput
          editable={Boolean(onChangeText)}
          placeholderTextColor={COLORS.faint}
          selectionColor={COLORS.primary}
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
        />
        {icon ? (
          iconLibrary === 'feather' ? (
            <Feather color={COLORS.subtle} name={icon as ComponentProps<typeof Feather>['name']} size={20} />
          ) : iconLibrary === 'material' ? (
            <MaterialIcons
              color={COLORS.subtle}
              name={icon as ComponentProps<typeof MaterialIcons>['name']}
              size={20}
            />
          ) : (
            <Ionicons color={COLORS.subtle} name={icon as ComponentProps<typeof Ionicons>['name']} size={20} />
          )
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
  },
  label: {
    color: COLORS.subtle,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    paddingLeft: 4,
  },
  shell: {
    minHeight: 56,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    backgroundColor: 'rgba(15, 23, 35, 0.55)',
    paddingHorizontal: 17,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  input: {
    flex: 1,
    color: COLORS.faint,
    fontSize: 16,
    paddingVertical: 16,
  },
});
