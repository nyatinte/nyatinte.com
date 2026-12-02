export const navigationProgressDelay = 150;

type NavigationSnapshot = {
  from: { url: { pathname: string } } | null;
  to: { url: { pathname: string } } | null;
};

export function shouldShowNavigationProgress(
  navigation: NavigationSnapshot,
): boolean {
  return (
    navigation.to !== null &&
    navigation.from?.url.pathname !== navigation.to.url.pathname
  );
}

export function createNavigationProgressVisibility(
  setVisible: (visible: boolean) => void,
  delay = navigationProgressDelay,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;

  function cancel() {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
  }

  return {
    sync(pending: boolean) {
      cancel();
      if (pending) {
        timer = setTimeout(() => {
          timer = undefined;
          setVisible(true);
        }, delay);
        return;
      }
      setVisible(false);
    },
    dispose() {
      cancel();
      setVisible(false);
    },
  };
}
