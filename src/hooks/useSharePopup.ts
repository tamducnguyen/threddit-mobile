import { useEffect, useRef, useState } from "react";
import { shareContent } from "../api/content";

type SharePopupTarget = {
  contentId: number;
};

type UseSharePopupOptions<TTarget extends SharePopupTarget> = {
  onError?: (error: unknown, target: TTarget) => void;
  onSuccess?: (target: TTarget, message: string) => void;
};

export function useSharePopup<TTarget extends SharePopupTarget>({
  onError,
  onSuccess,
}: UseSharePopupOptions<TTarget>) {
  const isMountedRef = useRef(true);
  const [activeShareTarget, setActiveShareTarget] = useState<TTarget | null>(
    null,
  );
  const [isShareSubmitting, setIsShareSubmitting] = useState(false);
  const [shareMessage, setShareMessage] = useState("");

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const openSharePopup = (target: TTarget, nextMessage = "") => {
    setShareMessage(nextMessage);
    setActiveShareTarget(target);
  };

  const closeSharePopup = () => {
    if (isShareSubmitting) {
      return;
    }

    setActiveShareTarget(null);
    setShareMessage("");
  };

  const submitShare = async () => {
    if (!activeShareTarget || isShareSubmitting) {
      return;
    }

    setIsShareSubmitting(true);

    try {
      await shareContent(activeShareTarget.contentId, shareMessage);
      onSuccess?.(activeShareTarget, shareMessage);

      if (isMountedRef.current) {
        setActiveShareTarget(null);
        setShareMessage("");
      }
    } catch (error) {
      onError?.(error, activeShareTarget);
    } finally {
      if (isMountedRef.current) {
        setIsShareSubmitting(false);
      }
    }
  };

  return {
    activeShareTarget,
    closeSharePopup,
    isShareSubmitting,
    openSharePopup,
    setShareMessage,
    shareMessage,
    submitShare,
  };
}
