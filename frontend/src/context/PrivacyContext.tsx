import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

interface PrivacyContextValue {
  hideBalances: boolean;
  toggleHideBalances: () => void;
  setHideBalances: (hidden: boolean) => void;
}

const STORAGE_KEY = 'lamna-hide-balances';

const PrivacyContext = createContext<PrivacyContextValue | null>(null);

function readInitialPrivacy(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const [hideBalances, setHideBalancesState] = useState<boolean>(readInitialPrivacy);

  const setHideBalances = useCallback((hidden: boolean) => {
    setHideBalancesState(hidden);
    try {
      window.localStorage.setItem(STORAGE_KEY, String(hidden));
    } catch {
      // ignorar si el almacenamiento está restringido
    }
  }, []);

  const toggleHideBalances = useCallback(() => {
    setHideBalancesState((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // ignorar
      }
      return next;
    });
  }, []);

  const value = useMemo<PrivacyContextValue>(
    () => ({ hideBalances, toggleHideBalances, setHideBalances }),
    [hideBalances, toggleHideBalances, setHideBalances],
  );

  return <PrivacyContext.Provider value={value}>{children}</PrivacyContext.Provider>;
}

export function usePrivacy(): PrivacyContextValue {
  const ctx = useContext(PrivacyContext);
  if (!ctx) {
    throw new Error('usePrivacy debe utilizarse dentro de un <PrivacyProvider>');
  }
  return ctx;
}
