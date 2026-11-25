'use client';

import type { AssistantHistoryItem } from '@growthplug-care/shared-types';
import { Paginator, SideSlider, formatDateTime, usePaginatedList } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import styles from './Assistant.module.css';

interface AssistantHistoryProps {
  open: boolean;
  onClose: () => void;
  onOpen: (item: AssistantHistoryItem) => void;
}

/** The person's own earlier questions. Opening one shows that question and answer again. */
export function AssistantHistory({ open, onClose, onOpen }: AssistantHistoryProps) {
  return (
    <SideSlider title="Your earlier questions" open={open} onClose={onClose}>
      {open ? <HistoryList onOpen={onOpen} /> : null}
    </SideSlider>
  );
}

function HistoryList({ onOpen }: { onOpen: (item: AssistantHistoryItem) => void }) {
  const list = usePaginatedList<AssistantHistoryItem>((query) => services.assistant.history({ ...query, limit: 10 }), {});
  if (list.loading && !list.rows.length) return <p className={styles.empty}>Loading…</p>;
  if (!list.rows.length) return <p className={styles.empty}>You have not asked anything yet.</p>;
  return (
    <>
      <ul className={styles.history}>
        {list.rows.map((item) => (
          <li key={item.id}>
            <button type="button" className={styles.historyItem} onClick={() => onOpen(item)}>
              <span className={styles.historyWhen}>{formatDateTime(item.createdAt)}</span>
              {item.question}
            </button>
          </li>
        ))}
      </ul>
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
    </>
  );
}
