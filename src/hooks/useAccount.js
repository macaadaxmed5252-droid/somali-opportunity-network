import { useEffect, useState, useSyncExternalStore } from "react";
import {
  deleteAccount,
  getAccount,
  loadAccount,
  pushAccountData,
  signInHref,
  signOut,
  subscribeAccount,
} from "../services/accountClient.js";
import { forgetAccountData, startAccountSync, unlinkAccount } from "../services/accountSync.js";
import { loadPlanModule } from "../services/planClient.js";
import { loadProfileModule } from "../services/profileClient.js";
import { loadStore } from "../services/storeClient.js";

let syncStatus = "idle";
const statusListeners = new Set();
const setSyncStatus = (next) => {
  syncStatus = next;
  for (const listener of [...statusListeners]) listener();
};
const subscribeStatus = (listener) => {
  statusListeners.add(listener);
  return () => statusListeners.delete(listener);
};

/**
 * Runs once in the root layout: asks who is signed in and, while signed in, keeps this
 * browser's profile, saved list and recently viewed in step with the account.
 */
export function useAccountSync() {
  const account = useSyncExternalStore(subscribeAccount, getAccount);
  useEffect(() => {
    loadAccount();
  }, []);
  useEffect(() => {
    if (account.status === "signed_out") unlinkAccount();
    if (account.status !== "signed_in") return undefined;
    let stop = null;
    let cancelled = false;
    Promise.all([loadProfileModule(), loadStore(), loadPlanModule()]).then(
      ([profileModule, store, planModule]) => {
        if (cancelled) return;
        stop = startAccountSync({
          remote: account.data ?? {},
          picture: account.user?.picture ?? null,
          profileStore: profileModule.profileStore,
          planStore: planModule.planStore,
          store,
          push: pushAccountData,
          onStatus: setSyncStatus,
        });
      },
      () => setSyncStatus("failed"),
    );
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [account.status, account.data, account.user?.picture]);
}

/** The account for pages: who is signed in, sync status, and sign in / out / delete. */
export function useAccount() {
  const account = useSyncExternalStore(subscribeAccount, getAccount);
  const sync = useSyncExternalStore(subscribeStatus, () => syncStatus);
  const [busy, setBusy] = useState(false);

  const run = async (work) => {
    setBusy(true);
    try {
      await work();
      return true;
    } catch {
      return false;
    } finally {
      setBusy(false);
    }
  };

  return {
    status: account.status,
    user: account.user,
    sync,
    busy,
    signInHref,
    signOut: () =>
      run(async () => {
        await signOut();
        const [profileModule, store, planModule] = await Promise.all([
          loadProfileModule(),
          loadStore(),
          loadPlanModule(),
        ]);
        forgetAccountData({
          profileStore: profileModule.profileStore,
          store,
          planStore: planModule.planStore,
        });
      }),
    deleteAccount: () =>
      run(async () => {
        await deleteAccount();
        unlinkAccount();
      }),
  };
}
