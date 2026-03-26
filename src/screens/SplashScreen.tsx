import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { hydrateAccessToken } from "../api/session";
import { getCurrentProfile } from "../api/profile";
import { AppLogo, GlowBackdrop } from "../components";
import { useAppLanguage } from "../i18n";
import { COLORS } from "../theme";

type SplashScreenProps = {
  minimumDurationMs?: number;
  onAuthenticated: () => void;
  onUnauthenticated: () => void;
};

export function SplashScreen({
  minimumDurationMs = 1800,
  onAuthenticated,
  onUnauthenticated,
}: SplashScreenProps) {
  const { t } = useAppLanguage();

  useEffect(() => {
    let isMounted = true;

    const resolveSession = async () => {
      const delayPromise = new Promise((resolve) => {
        setTimeout(resolve, minimumDurationMs);
      });
      const accessToken = await hydrateAccessToken();

      if (!accessToken) {
        await delayPromise;

        if (isMounted) {
          onUnauthenticated();
        }
        return;
      }

      try {
        await Promise.all([delayPromise, getCurrentProfile()]);

        if (isMounted) {
          onAuthenticated();
        }
      } catch {
        if (isMounted) {
          onUnauthenticated();
        }
      }
    };

    void resolveSession();

    return () => {
      isMounted = false;
    };
  }, [minimumDurationMs, onAuthenticated, onUnauthenticated]);

  return (
    <View style={styles.screen}>
      <GlowBackdrop />

      <View style={styles.content}>
        <View style={styles.brandBlock}>
          <AppLogo style={styles.logo} />
          <Text style={styles.tagline}>{t("splash_tagline")}</Text>
        </View>

        <ActivityIndicator
          color={COLORS.primary}
          size="small"
          style={styles.loader}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.screen,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 33,
    paddingVertical: 48,
  },
  brandBlock: {
    alignItems: "center",
    paddingTop: 80,
    paddingBottom: 64,
    transform: [{ translateY: -24 }],
  },
  loader: {
    position: "absolute",
    bottom: 56,
  },
  logo: {
    fontSize: 80,
    letterSpacing: 1.5,
    textShadowColor: "rgba(59, 130, 246, 0.3)",
    textShadowRadius: 10,
    marginBottom: 16,
  },
  tagline: {
    color: COLORS.primary,
    fontSize: 20,
    letterSpacing: 1.5,
    textAlign: "center",
    fontWeight: "400",
    fontFamily: "Space",
  },
});
