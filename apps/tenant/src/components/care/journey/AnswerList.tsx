import { answerText, visibleQuestions } from '@growthplug-care/shared-types';
import type { AnswerListProps } from '../../../interfaces/care-journey.interface';

/** Completed answers, marking what differs from the approved answers when a change is being reviewed. */
export function AnswerList({ definition, answers, previous }: AnswerListProps) {
  const visible = new Set(visibleQuestions(definition, answers).map((question) => question.id));
  return (
    <div className="stack">
      {definition.sections.map((section) => (
        <section key={section.id} className="card">
          <h3 style={{ marginTop: 0 }}>{section.title}</h3>
          <dl>
            {section.questions.filter((question) => visible.has(question.id)).map((question) => {
              const changed = previous && answerText(previous[question.id]) !== answerText(answers[question.id]);
              return (
                <div key={question.id} style={{ marginBottom: '.8rem' }}>
                  <dt className="muted small-text">{question.label}</dt>
                  <dd style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{answerText(answers[question.id])}</dd>
                  {changed ? <dd className="muted small-text" style={{ margin: 0 }}>Changed. Approved answer: {answerText(previous[question.id])}</dd> : null}
                </div>
              );
            })}
          </dl>
        </section>
      ))}
    </div>
  );
}
