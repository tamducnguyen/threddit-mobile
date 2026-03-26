import { Feather, Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ReactNode } from "react";
import {
  type GestureResponderEvent,
  type LayoutRectangle,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import AngryIcon from "../../assets/icons/angry-icon.svg";
import HahaIcon from "../../assets/icons/haha-icon.svg";
import LoveIcon from "../../assets/icons/love-icon.svg";
import SadIcon from "../../assets/icons/sad-icon.svg";
import ThumbsUpDefaultIcon from "../../assets/icons/thumbs-up-default-icon.svg";
import ThumbsUpIcon from "../../assets/icons/thumbs-up-icon.svg";
import WowIcon from "../../assets/icons/wow-icon.svg";
import { COLORS } from "../theme";
import {
  ReactionSelectionPopover,
  REACTION_OPTIONS,
  type ReactionSelectionType,
} from "./ReactionSelectionPopover";

type InteractionBarProps = {
  commentCount: number;
  isSaved?: boolean;
  isShared?: boolean;
  onCommentPress?: () => void;
  onReactionLongPress?: () => void;
  onReactionPickerVisibilityChange?: (visible: boolean) => void;
  onReactionPress?: () => void;
  onReactionSelect?: (reaction: ReactionSelectionType) => void;
  onSavePress?: () => void;
  onSharePress?: () => void;
  reaction?: ReactionSelectionType | null;
  reactionCount: number;
  saveCount: number;
  shareCount: number;
  style?: StyleProp<ViewStyle>;
};

type ItemProps = {
  active?: boolean;
  icon: ReactNode;
  label: string;
  onLongPress?: () => void;
  onPress?: () => void;
  onPressOut?: (event: GestureResponderEvent) => void;
  onTouchMove?: (event: GestureResponderEvent) => void;
  pressRetentionOffset?: number | { bottom: number; left: number; right: number; top: number };
};

function formatMetric(value: number) {
  if (value >= 1000) {
    return `${Math.round(value / 100) / 10}k`;
  }

  return String(value);
}

function ReactionIcon({
  reaction,
}: {
  reaction?: ReactionSelectionType | null;
}) {
  switch (reaction) {
    case "haha":
      return <HahaIcon height={20} width={20} />;
    case "angry":
      return <AngryIcon height={20} width={20} />;
    case "love":
      return <LoveIcon height={20} width={20} />;
    case "sad":
      return <SadIcon height={20} width={20} />;
    case "wow":
      return <WowIcon height={20} width={20} />;
    case "like":
      return <ThumbsUpIcon height={18.333} width={19.25} />;
    default:
      return <ThumbsUpDefaultIcon height={18.333} width={19.25} />;
  }
}

function InteractionItem({
  active = false,
  icon,
  label,
  onLongPress,
  onPress,
  onPressOut,
  onTouchMove,
  pressRetentionOffset,
}: ItemProps) {
  return (
    <Pressable
      delayLongPress={220}
      hitSlop={8}
      onLongPress={onLongPress}
      onPress={onPress}
      onPressOut={onPressOut}
      onTouchMove={onTouchMove}
      pressRetentionOffset={pressRetentionOffset}
      style={({ pressed }) => [
        styles.itemButton,
        pressed && styles.itemButtonPressed,
      ]}
    >
      {icon}
      <Text style={[styles.itemLabel, active && styles.itemLabelActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function InteractionBar({
  commentCount,
  isSaved = false,
  isShared = false,
  onCommentPress,
  onReactionLongPress,
  onReactionPickerVisibilityChange,
  onReactionPress,
  onReactionSelect,
  onSavePress,
  onSharePress,
  reaction = null,
  reactionCount,
  saveCount,
  shareCount,
  style,
}: InteractionBarProps) {
  const isReactionActive = reaction !== null;
  const [isPickerVisible, setIsPickerVisible] = useState(false);
  const [hoveredReaction, setHoveredReaction] =
    useState<ReactionSelectionType | null>(null);
  const suppressNextReactionPressRef = useRef(false);
  const pickerBoundsRef = useRef<LayoutRectangle | null>(null);
  const optionLayoutsRef = useRef<
    Partial<Record<ReactionSelectionType, LayoutRectangle>>
  >({});
  const pickerWrapRef = useRef<View>(null);

  const closePicker = () => {
    onReactionPickerVisibilityChange?.(false);
    setHoveredReaction(null);
    setIsPickerVisible(false);
    pickerBoundsRef.current = null;
    optionLayoutsRef.current = {};
  };

  const handlePickerLayout = () => {
    requestAnimationFrame(() => {
      pickerWrapRef.current?.measureInWindow((x, y, width, height) => {
        pickerBoundsRef.current = { height, width, x, y };
      });
    });
  };

  const handleOptionLayout = (
    nextReaction: ReactionSelectionType,
    layout: LayoutRectangle,
  ) => {
    optionLayoutsRef.current[nextReaction] = layout;
  };

  const getReactionAtPosition = (
    pageX: number,
    pageY: number,
  ): ReactionSelectionType | "outside" | null => {
    const pickerBounds = pickerBoundsRef.current;

    if (!pickerBounds) {
      return null;
    }

    const insidePicker =
      pageX >= pickerBounds.x &&
      pageX <= pickerBounds.x + pickerBounds.width &&
      pageY >= pickerBounds.y &&
      pageY <= pickerBounds.y + pickerBounds.height;

    if (!insidePicker) {
      return "outside";
    }

    for (const reactionKey of REACTION_OPTIONS) {
      const optionLayout = optionLayoutsRef.current[reactionKey];

      if (!optionLayout) {
        continue;
      }

      const optionLeft = pickerBounds.x + optionLayout.x;
      const optionTop = pickerBounds.y + optionLayout.y;
      const insideOption =
        pageX >= optionLeft &&
        pageX <= optionLeft + optionLayout.width &&
        pageY >= optionTop &&
        pageY <= optionTop + optionLayout.height;

      if (insideOption) {
        return reactionKey;
      }
    }

    return null;
  };

  const handleReactionLongPress = () => {
    suppressNextReactionPressRef.current = true;
    setIsPickerVisible(true);
    setHoveredReaction(null);
    onReactionPickerVisibilityChange?.(true);
    onReactionLongPress?.();
  };

  const handleReactionPress = () => {
    if (suppressNextReactionPressRef.current) {
      suppressNextReactionPressRef.current = false;
      return;
    }

    setIsPickerVisible(false);
    setHoveredReaction(null);
    onReactionPress?.();
  };

  const handleReactionSelect = (nextReaction: ReactionSelectionType) => {
    suppressNextReactionPressRef.current = false;
    closePicker();
    onReactionSelect?.(nextReaction);
  };

  const handleReactionTouchMove = (event: GestureResponderEvent) => {
    if (!isPickerVisible) {
      return;
    }

    const hovered = getReactionAtPosition(
      event.nativeEvent.pageX,
      event.nativeEvent.pageY,
    );

    if (hovered === "outside") {
      setHoveredReaction(null);
      return;
    }

    setHoveredReaction(hovered);
  };

  const handleReactionPressOut = (event: GestureResponderEvent) => {
    if (!isPickerVisible) {
      return;
    }

    const hovered = getReactionAtPosition(
      event.nativeEvent.pageX,
      event.nativeEvent.pageY,
    );

    if (hovered && hovered !== "outside") {
      handleReactionSelect(hovered);
      return;
    }

    closePicker();
  };

  const handleSecondaryAction = (callback?: () => void) => () => {
    closePicker();
    callback?.();
  };

  return (
    <View style={[styles.container, style]}>
      {isPickerVisible ? (
        <View pointerEvents="box-none" ref={pickerWrapRef} style={styles.popoverWrap}>
          <ReactionSelectionPopover
            activeReaction={hoveredReaction}
            onLayout={handlePickerLayout}
            onOptionLayout={handleOptionLayout}
            onSelect={handleReactionSelect}
          />
        </View>
      ) : null}

      <View style={styles.itemColumn}>
        <InteractionItem
          active={isReactionActive}
          icon={<ReactionIcon reaction={reaction} />}
          label={formatMetric(reactionCount)}
          onLongPress={handleReactionLongPress}
          onPress={handleReactionPress}
          onPressOut={handleReactionPressOut}
          onTouchMove={handleReactionTouchMove}
          pressRetentionOffset={{
            bottom: 32,
            left: 220,
            right: 220,
            top: 120,
          }}
        />
      </View>

      <View style={styles.divider} />

      <View style={styles.itemColumn}>
        <InteractionItem
          icon={
            <Ionicons
              color={COLORS.muted}
              name="chatbubble-outline"
              size={20}
            />
          }
          label={formatMetric(commentCount)}
          onPress={handleSecondaryAction(onCommentPress)}
        />
      </View>

      <View style={styles.divider} />

      <View style={styles.itemColumn}>
        <InteractionItem
          active={isShared}
          icon={
            <Feather
              color={isShared ? COLORS.primary : COLORS.muted}
              name="share-2"
              size={20}
            />
          }
          label={formatMetric(shareCount)}
          onPress={handleSecondaryAction(onSharePress)}
        />
      </View>

      <View style={styles.divider} />

      <View style={styles.itemColumn}>
        <InteractionItem
          active={isSaved}
          icon={
            <Ionicons
              color={isSaved ? COLORS.primary : COLORS.muted}
              name={isSaved ? "bookmark" : "bookmark-outline"}
              size={20}
            />
          }
          label={formatMetric(saveCount)}
          onPress={handleSecondaryAction(onSavePress)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 8,
  },
  popoverWrap: {
    position: "absolute",
    left: 0,
    bottom: 44,
    zIndex: 10,
  },
  itemColumn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  itemButton: {
    minHeight: 32,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
  },
  itemButtonPressed: {
    opacity: 0.72,
  },
  itemLabel: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16,
  },
  itemLabelActive: {
    color: COLORS.primary,
  },
  divider: {
    width: 1,
    alignSelf: "stretch",
    backgroundColor: "rgba(45, 55, 72, 0.3)",
  },
});
