import { useState, type ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { COLORS } from '../theme';

type InputFieldProps = {
  label?: string;
  placeholder: string;
  value: string;
  onChangeText: (text: string) => void;
  secureTextEntry?: boolean;
  icon?: ComponentProps<typeof Ionicons>['name'];
};

export function InputField({
  label,
  placeholder,
  value,
  onChangeText,
  secureTextEntry,
  icon,
}: InputFieldProps) {
  const isPasswordField = Boolean(secureTextEntry);
  const [isHidden, setIsHidden] = useState(isPasswordField);

  return (
    <View style={styles.wrap}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.inputShell}>
        <TextInput
          placeholder={placeholder}
          placeholderTextColor={COLORS.subtle}
          secureTextEntry={isPasswordField ? isHidden : secureTextEntry}
          selectionColor={COLORS.primary}
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
        />
        {icon ? (
          isPasswordField ? (
            <Pressable
              hitSlop={10}
              onPress={() => setIsHidden((current) => !current)}
              style={({ pressed }) => [styles.trailingIconButton, pressed && styles.iconButtonPressed]}
            >
              <Ionicons
                color={COLORS.subtle}
                name={isHidden ? 'eye-off-outline' : 'eye-outline'}
                size={20}
              />
            </Pressable>
          ) : (
            <Ionicons color={COLORS.subtle} name={icon} size={20} style={styles.trailingIcon} />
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
    paddingLeft: 4,
    textTransform: 'uppercase',
  },
  inputShell: {
    minHeight: 56,
    paddingLeft: 17,
    paddingRight: 49,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    backgroundColor: 'rgba(15, 23, 35, 0.55)',
    justifyContent: 'center',
  },
  input: {
    color: COLORS.text,
    fontSize: 16,
    paddingVertical: 16,
  },
  trailingIcon: {
    position: 'absolute',
    right: 16,
    top: 18,
  },
  trailingIconButton: {
    position: 'absolute',
    right: 12,
    top: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonPressed: {
    opacity: 0.72,
  },
});
