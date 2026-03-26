import { useRef } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { COLORS } from '../theme';

export type MoreOptionAnchor = {
  height: number;
  width: number;
  x: number;
  y: number;
};

type MoreOptionButtonProps = {
  isOwner?: boolean;
  onPress?: (anchor: MoreOptionAnchor) => void;
  style?: StyleProp<ViewStyle>;
};

export function MoreOptionButton({
  isOwner = false,
  onPress,
  style,
}: MoreOptionButtonProps) {
  const buttonRef = useRef<View>(null);

  void isOwner;

  const handlePress = () => {
    buttonRef.current?.measureInWindow((x, y, width, height) => {
      onPress?.({ height, width, x, y });
    });
  };

  return (
    <Pressable
      ref={buttonRef}
      hitSlop={8}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.button,
        style,
        pressed && styles.buttonPressed,
      ]}
    >
      <View style={styles.dotRow}>
        <View style={styles.dot} />
        <View style={styles.dot} />
        <View style={styles.dot} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 21.333,
    height: 21.333,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  buttonPressed: {
    opacity: 0.72,
  },
  dotRow: {
    width: 13.333,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dot: {
    width: 3.333,
    height: 3.333,
    borderRadius: 999,
    backgroundColor: COLORS.muted,
  },
});
