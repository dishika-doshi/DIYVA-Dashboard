import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRecoilValue } from "recoil";
import { userAccountState, userPermissionsState, userRoleState } from "../State/User";
import { canPerform, permissionMap } from "../Utils/permissions";

/** const can = useCan(); can("createDeal") - uses the same rule as PermissionWrapper. */
export function useCan() {
  const role = useRecoilValue(userRoleState);
  const permissions = useRecoilValue(userPermissionsState);
  const account = useRecoilValue(userAccountState);
  return useCallback((key) => canPerform(account, role, permissions, [permissionMap[key]]), [account, role, permissions]);
}

export function useDebounced(value, ms = 350) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/**
 * Runs `load` now and whenever `deps` change. Earlier data stays on screen while it refreshes, and an
 * answer that arrives after a newer request was sent is ignored.
 */
export function useAsync(load, deps) {
  const [state, setState] = useState({ data: null, loading: true, error: "" });
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const id = ++latest.current;
    setState((s) => ({ ...s, loading: true, error: "" }));
    try {
      const data = await load();
      if (id === latest.current) setState({ data, loading: false, error: "" });
    } catch (error) {
      if (id === latest.current) setState((s) => ({ ...s, loading: false, error: error.message || "Something went wrong." }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    const requests = latest;
    reload();
    return () => { requests.current += 1; };
  }, [reload]);

  const setData = useCallback((next) => setState((s) => ({ ...s, data: typeof next === "function" ? next(s.data) : next })), []);
  return { ...state, reload, setData };
}

/** Search box + paging for a list endpoint. `fetcher({ page, limit, search })` resolves with { rows, paging }. */
export function usePagedList(fetcher, deps = [], initialLimit = 25) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(initialLimit);
  const term = useDebounced(search.trim());
  const key = JSON.stringify([term, limit, ...deps]);
  const [pageKey, setPageKey] = useState(key);

  // A new search, filter or page size starts again from page 1, before anything is requested.
  if (pageKey !== key) {
    setPageKey(key);
    setPage(1);
  }

  const list = useAsync(() => fetcher({ page, limit, search: term }), [page, key]);
  const rows = list.data?.rows || [];
  const { paging } = list.data || {};

  // Deleting the last row of the last page leaves it empty: step back.
  useEffect(() => {
    if (!list.loading && paging && page > paging.pages) setPage(paging.pages);
  }, [list.loading, paging, page]);

  return { ...list, rows, paging, search, setSearch, page, setPage, limit, setLimit, term };
}

/** Client-side sorting. `getters` maps a sort key to (row) => value. */
export function useSort(rows, getters, initial = { key: null, direction: "asc" }) {
  const [sort, setSort] = useState(initial);
  const toggle = useCallback(
    (key) => setSort((s) => ({ key, direction: s.key === key && s.direction === "asc" ? "desc" : "asc" })),
    []
  );
  const sorted = useMemo(() => {
    const get = getters[sort.key];
    if (!get) return rows;
    const sign = sort.direction === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const x = get(a);
      const y = get(b);
      if (x == null || x === "") return y == null || y === "" ? 0 : 1;
      if (y == null || y === "") return -1;
      return sign * (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), undefined, { sensitivity: "base", numeric: true }));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, sort]);
  return { sorted, sort, toggle, setSort };
}
