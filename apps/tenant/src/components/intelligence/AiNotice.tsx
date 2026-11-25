import { AI_REVIEW_NOTICE, TEMPLATE_MODE_NOTE } from '../../constants/intelligence';

/** Always shown above machine-written content. `template` adds the note that no AI was used. */
export function AiNotice({ templateMode }: { templateMode?: boolean }) {
  return (
    <div className="alert a" role="note" style={{ marginBottom: '1rem' }}>
      <strong>Review before use.</strong> {AI_REVIEW_NOTICE}
      {templateMode ? <div className="cell-sub" style={{ marginTop: '.25rem' }}>{TEMPLATE_MODE_NOTE}</div> : null}
    </div>
  );
}
