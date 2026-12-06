"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import { fetchAuthenticatedJson } from "@/lib/api";
import { clearToken, getToken } from "@/lib/auth";
import type {
  AuthUser,
  BusinessMembership,
  DatasetListItem,
} from "@/types/api";

const BUSINESS_STORAGE_KEY = "demandlens_business_id";
const DATASET_STORAGE_PREFIX = "demandlens_dataset_id_";
const REQUEST_TIMEOUT_MS = 15000;

function subscribeTokenStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

function getTokenPresentSnapshot(): boolean {
  return Boolean(getToken());
}

function getServerTokenPresentSnapshot(): boolean {
  return true;
}

type WorkspaceContextValue = {
  token: string | null;
  user: AuthUser | null;
  businesses: BusinessMembership[];
  selectedBusinessId: number | null;
  selectedBusiness: BusinessMembership | null;
  setSelectedBusinessId: (businessId: number) => void;
  createBusiness: (businessName: string) => Promise<BusinessMembership>;
  datasets: DatasetListItem[];
  processedDatasets: DatasetListItem[];
  selectedDatasetId: number | null;
  selectedDataset: DatasetListItem | null;
  setSelectedDatasetId: (datasetId: number | null) => void;
  loading: boolean;
  datasetsLoading: boolean;
  error: string;
  datasetsError: string;
  requiresAuth: boolean;
  refreshDatasets: () => Promise<void>;
  deleteDataset: (datasetId: number) => Promise<void>;
  retryWorkspace: () => void;
  signOut: () => void;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const routerRef = useRef(router);

  useEffect(() => {
    routerRef.current = router;
  }, [router]);

  const hasStoredToken = useSyncExternalStore(
    subscribeTokenStorage,
    getTokenPresentSnapshot,
    getServerTokenPresentSnapshot
  );

  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [businesses, setBusinesses] = useState<BusinessMembership[]>([]);
  const [selectedBusinessId, setSelectedBusinessIdState] = useState<
    number | null
  >(null);
  const [datasets, setDatasets] = useState<DatasetListItem[]>([]);
  const [selectedDatasetId, setSelectedDatasetIdState] = useState<
    number | null
  >(null);
  const [bootstrapDone, setBootstrapDone] = useState(false);
  const [loadedBusinessId, setLoadedBusinessId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [datasetsError, setDatasetsError] = useState("");
  const [authExpired, setAuthExpired] = useState(false);
  const [bootstrapAttempt, setBootstrapAttempt] = useState(0);

  const signOut = useCallback(() => {
    clearToken();
    setToken(null);
    setUser(null);
    setBusinesses([]);
    setDatasets([]);
    setSelectedBusinessIdState(null);
    setSelectedDatasetIdState(null);
    setLoadedBusinessId(null);
    setDatasetsError("");
    setAuthExpired(true);
    routerRef.current.replace("/login");
  }, []);

  const retryWorkspace = useCallback(() => {
    setError("");
    setDatasetsError("");
    setAuthExpired(false);
    setBootstrapDone(false);
    setBootstrapAttempt((attempt) => attempt + 1);
  }, []);

  const setSelectedBusinessId = useCallback((businessId: number) => {
    setDatasetsError("");
    setDatasets([]);
    setSelectedDatasetIdState(null);
    setLoadedBusinessId(null);
    setSelectedBusinessIdState(businessId);
    try {
      window.localStorage.setItem(BUSINESS_STORAGE_KEY, String(businessId));
    } catch {
      // Ignore storage errors.
    }
  }, []);

  const setSelectedDatasetId = useCallback(
    (datasetId: number | null) => {
      setSelectedDatasetIdState(datasetId);
      if (selectedBusinessId === null) return;
      try {
        const key = `${DATASET_STORAGE_PREFIX}${selectedBusinessId}`;
        if (datasetId === null) {
          window.localStorage.removeItem(key);
        } else {
          window.localStorage.setItem(key, String(datasetId));
        }
      } catch {
        // Ignore storage errors.
      }
    },
    [selectedBusinessId]
  );

  const createBusiness = useCallback(
    async (businessName: string): Promise<BusinessMembership> => {
      if (!token) {
        throw new Error("Sign in to create a business workspace.");
      }
      const created = await fetchAuthenticatedJson<BusinessMembership>(
        "/businesses",
        token,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ business_name: businessName }),
        }
      );

      setBusinesses((prev) => [...prev, created]);
      setSelectedBusinessId(created.business_id);
      return created;
    },
    [token, setSelectedBusinessId]
  );

  // Authenticate and load user + business memberships.
  useEffect(() => {
    const storedToken = getToken();
    if (!storedToken) {
      routerRef.current.replace("/login");
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(
      () => controller.abort(),
      REQUEST_TIMEOUT_MS
    );

    async function bootstrap() {
      try {
        const [me, memberships] = await Promise.all([
          fetchAuthenticatedJson<AuthUser>("/auth/me", storedToken!, {
            signal: controller.signal,
          }),
          fetchAuthenticatedJson<BusinessMembership[]>(
            "/businesses",
            storedToken!,
            { signal: controller.signal }
          ),
        ]);

        if (cancelled) return;

        setAuthExpired(false);
        setError("");
        setToken(storedToken);
        setUser(me);
        setBusinesses(memberships);

        if (memberships.length > 0) {
          let initialBusinessId = memberships[0].business_id;
          try {
            const saved = Number(
              window.localStorage.getItem(BUSINESS_STORAGE_KEY)
            );
            if (
              Number.isInteger(saved) &&
              memberships.some((m) => m.business_id === saved)
            ) {
              initialBusinessId = saved;
            }
          } catch {
            // Ignore storage errors.
          }
          setSelectedBusinessIdState(initialBusinessId);
        } else {
          setError("No business workspace was found for this account.");
        }
      } catch (err) {
        if (cancelled) return;
        const isAbort = err instanceof Error && err.name === "AbortError";
        const message = isAbort
          ? "Workspace request timed out. Please try again."
          : err instanceof Error
            ? err.message
            : "Authentication failed.";

        if (
          message.toLowerCase().includes("token") ||
          message.toLowerCase().includes("authenticated") ||
          message.toLowerCase().includes("user no longer exists")
        ) {
          clearToken();
          setToken(null);
          setAuthExpired(true);
          setError("Your session has expired. Please sign in again.");
          routerRef.current.replace("/login");
          return;
        }
        setError(message);
      } finally {
        window.clearTimeout(timeoutId);
        if (!cancelled) {
          setBootstrapDone(true);
        }
      }
    }

    void bootstrap();

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [bootstrapAttempt]);

  useEffect(() => {
    if (!token || selectedBusinessId === null) return;
    let cancelled = false;
    const controller = new AbortController();

    async function syncDatasets() {
      setDatasetsError("");
      try {
        const list = await fetchAuthenticatedJson<DatasetListItem[]>(
          `/businesses/${selectedBusinessId}/datasets`,
          token!,
          { signal: controller.signal }
        );
        if (cancelled) return;

        setDatasets(list);
        const processed = list.filter((d) => d.status === "processed");
        let chosen: number | null = processed[0]?.dataset_id ?? null;

        try {
          const saved = Number(
            window.localStorage.getItem(
              `${DATASET_STORAGE_PREFIX}${selectedBusinessId}`
            )
          );
          if (
            Number.isInteger(saved) &&
            processed.some((d) => d.dataset_id === saved)
          ) {
            chosen = saved;
          }
        } catch {
          // Ignore storage errors.
        }

        setSelectedDatasetIdState(chosen);
      } catch (err) {
        if (!cancelled) {
          setDatasetsError(
            err instanceof Error ? err.message : "Could not load datasets."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadedBusinessId(selectedBusinessId);
        }
      }
    }

    void syncDatasets();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [token, selectedBusinessId]);

  const requiresAuth = !hasStoredToken || authExpired;
  const loading = hasStoredToken && !authExpired && !bootstrapDone;

  const datasetsLoading =
    Boolean(token && selectedBusinessId !== null) &&
    loadedBusinessId !== selectedBusinessId;

  const refreshDatasets = useCallback(async () => {
    if (!token || selectedBusinessId === null) return;
    setDatasetsError("");
    setLoadedBusinessId(null);
    try {
      const list = await fetchAuthenticatedJson<DatasetListItem[]>(
        `/businesses/${selectedBusinessId}/datasets`,
        token
      );
      setDatasets(list);
      const processed = list.filter((d) => d.status === "processed");
      let chosen: number | null = processed[0]?.dataset_id ?? null;

      try {
        const saved = Number(
          window.localStorage.getItem(
            `${DATASET_STORAGE_PREFIX}${selectedBusinessId}`
          )
        );
        if (
          Number.isInteger(saved) &&
          processed.some((d) => d.dataset_id === saved)
        ) {
          chosen = saved;
        }
      } catch {
        // Ignore storage errors.
      }
      setSelectedDatasetIdState(chosen);
    } catch (err) {
      setDatasetsError(
        err instanceof Error ? err.message : "Could not load datasets."
      );
    } finally {
      setLoadedBusinessId(selectedBusinessId);
    }
  }, [token, selectedBusinessId]);

  const deleteDataset = useCallback(
    async (datasetId: number) => {
      if (!token || selectedBusinessId === null) {
        throw new Error("Active business workspace required.");
      }
      await fetchAuthenticatedJson<{ deleted: boolean; dataset_id: number }>(
        `/businesses/${selectedBusinessId}/datasets/${datasetId}`,
        token,
        {
          method: "DELETE",
        }
      );
      if (selectedDatasetId === datasetId) {
        setSelectedDatasetId(null);
      }
      await refreshDatasets();
    },
    [token, selectedBusinessId, selectedDatasetId, setSelectedDatasetId, refreshDatasets]
  );

  const processedDatasets = useMemo(
    () => datasets.filter((d) => d.status === "processed"),
    [datasets]
  );

  const selectedBusiness = useMemo(
    () =>
      businesses.find((b) => b.business_id === selectedBusinessId) ?? null,
    [businesses, selectedBusinessId]
  );

  const selectedDataset = useMemo(
    () =>
      datasets.find((d) => d.dataset_id === selectedDatasetId) ?? null,
    [datasets, selectedDatasetId]
  );

  const value: WorkspaceContextValue = {
    token,
    user,
    businesses,
    selectedBusinessId,
    selectedBusiness,
    setSelectedBusinessId,
    createBusiness,
    datasets,
    processedDatasets,
    selectedDatasetId,
    selectedDataset,
    setSelectedDatasetId,
    loading,
    datasetsLoading,
    error,
    datasetsError,
    requiresAuth,
    refreshDatasets,
    deleteDataset,
    retryWorkspace,
    signOut,
  };

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used inside WorkspaceProvider.");
  }
  return ctx;
}
