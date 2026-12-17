import { useEffect, useRef, useState } from 'react';

/** localStorage 持久化的 state（key 动态变化时同步读取新 key 的存储值） */
export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw !== null ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });

  /** 当前值对应的存储 key；与入参 key 不一致说明刚发生 key 切换 */
  const activeKeyRef = useRef<string>(key);
  /** key 切换时跳过旧值对新 key 的写入，等新值加载后再落盘 */
  const skipWriteRef = useRef<boolean>(false);

  // key 变化时（如编辑态 / 预览态动态切换）读取新 key 的存储值，避免沿用上一个 key 的内存值
  useEffect(() => {
    if (activeKeyRef.current === key) return;
    activeKeyRef.current = key;
    let next = initial;
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) next = JSON.parse(raw) as T;
    } catch {
      // 读失败则回退默认值
    }
    skipWriteRef.current = true;
    setValue(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (skipWriteRef.current) {
      skipWriteRef.current = false;
      return;
    }
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // 忽略写入异常（如隐私模式配额问题）
    }
  }, [key, value]);

  return [value, setValue] as const;
}