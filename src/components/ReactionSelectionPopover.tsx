import type { ComponentType } from "react";
import {
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type LayoutRectangle,
  type ViewStyle,
} from "react-native";
import AngryIcon from "../../assets/icons/angry-icon.svg";
import HahaIcon from "../../assets/icons/haha-icon.svg";
import LoveIcon from "../../assets/icons/love-icon.svg";
import SadIcon from "../../assets/icons/sad-icon.svg";
import ThumbsUpIcon from "../../assets/icons/thumbs-up-icon.svg";
import WowIcon from "../../assets/icons/wow-icon.svg";

export type ReactionSelectionType =
  | "haha"
  | "angry"
  | "love"
  | "like"
  | "sad"
  | "wow";

export const REACTION_OPTIONS: ReactionSelectionType[] = [
  "like",
  "love",
  "haha",
  "wow",
  "sad",
  "angry",
];

type ReactionSelectionPopoverProps = {
  activeReaction?: ReactionSelectionType | null;
  onLayout?: (event: LayoutChangeEvent) => void;
  onOptionLayout?: (
    reaction: ReactionSelectionType,
    layout: LayoutRectangle,
  ) => void;
  onSelect?: (reaction: ReactionSelectionType) => void;
  style?: StyleProp<ViewStyle>;
};

type ReactionOption = {
  icon: ComponentType<{ height?: number; width?: number }>;
  key: ReactionSelectionType;
};

const REACTION_OPTION_ITEMS: ReactionOption[] = [
  { key: "like", icon: ThumbsUpIcon },
  { key: "love", icon: LoveIcon },
  { key: "haha", icon: HahaIcon },
  { key: "wow", icon: WowIcon },
  { key: "sad", icon: SadIcon },
  { key: "angry", icon: AngryIcon },
];

export function ReactionSelectionPopover({
  activeReaction = null,
  onLayout,
  onOptionLayout,
  onSelect,
  style,
}: ReactionSelectionPopoverProps) {
  return (
    <View onLayout={onLayout} style={[styles.container, style]}>
      {REACTION_OPTION_ITEMS.map(({ icon: Icon, key }) => (
        <Pressable
          key={key}
          hitSlop={6}
          onLayout={(event) => {
            onOptionLayout?.(key, event.nativeEvent.layout);
          }}
          onPress={() => onSelect?.(key)}
          style={({ pressed }) => [
            styles.iconButton,
            activeReaction === key && styles.iconButtonActive,
            pressed && styles.iconButtonPressed,
          ]}
        >
          <Icon height={30} width={30} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 330,
    minHeight: 51,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 30,
    backgroundColor: "rgba(18, 24, 38, 0.95)",
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  iconButton: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ scale: 1 }],
  },
  iconButtonActive: {
    transform: [{ scale: 3 }],
    paddingBottom: 30,
  },
  iconButtonPressed: {
    transform: [{ scale: 0.92 }],
    opacity: 0.9,
  },
});
