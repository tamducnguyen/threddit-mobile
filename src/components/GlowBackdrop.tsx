import type { StyleProp, ViewStyle } from "react-native";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, FeGaussianBlur, Filter } from "react-native-svg";

export function GlowBackdrop() {
  return (
    <>
      <GlowOrb idSuffix="top" style={styles.orbTop} />
      <GlowOrb idSuffix="bottom" style={styles.orbBottom} />
    </>
  );
}

function GlowOrb({
  idSuffix,
  style,
}: {
  idSuffix: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View pointerEvents="none" style={[styles.orbWrap, style]}>
      <Svg height={420} viewBox="0 0 420 420" width={420}>
        <Defs>
          <Filter
            height="220%"
            id={`blur-${idSuffix}`}
            width="220%"
            x="-60%"
            y="-60%"
          >
            <FeGaussianBlur stdDeviation="56" />
          </Filter>
        </Defs>

        <Circle
          cx="210"
          cy="210"
          fill="rgba(59, 130, 246, 0.2)"
          filter={`url(#blur-${idSuffix})`}
          r="112"
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  orbWrap: {
    position: "absolute",
    width: 420,
    height: 420,
  },
  orbTop: {
    top: -170,
    left: -170,
  },
  orbBottom: {
    right: -170,
    bottom: -170,
  },
});
