import { useState } from "react";
import { activeQuestionFlags, answerValueOf, encodeAnswers, LINK_DONE_LABEL, NO_LABEL, REJECTED_ANSWER, YES_LABEL, type QuestionOption, type QuestionSpec } from "@branchboard/core";

export interface RequestData {
  id: string;
  kind: "approval" | "question";
  title: string;
  detail?: string;
  options: string[];
  questions?: QuestionSpec[];
}

export type AnswerRequest = (requestId: string, answer: string, message?: string) => unknown;

type Reply = (answer: string, message?: string) => void;

const toggled = (chosen: string[], label: string, multiple: boolean): string[] => {
  if (chosen.includes(label)) return chosen.filter((entry) => entry !== label);
  return multiple ? [...chosen, label] : [label];
};

const CHOICE_ONLY_KINDS: Array<QuestionSpec["kind"]> = ["boolean", "link"];

const CUSTOM_ANSWER_LABEL = "Custom Answer";

const takesText = (spec: QuestionSpec): boolean => !spec.choiceOnly && !CHOICE_ONLY_KINDS.includes(spec.kind);

const hasCustomChoice = (spec: QuestionSpec): boolean => takesText(spec) && optionsOf(spec).length > 0;

const placeholderOf = (spec: QuestionSpec): string => {
  if (spec.kind === "number" || spec.kind === "integer") return "Type a number";
  return "Type your answer";
};

const optionsOf = (spec: QuestionSpec): QuestionOption[] => {
  if (spec.options.length > 0) return spec.options;
  if (spec.kind === "boolean") return [{ label: YES_LABEL }, { label: NO_LABEL }];
  return spec.kind === "link" ? [{ label: LINK_DONE_LABEL }] : [];
};

const invalidAnswerMessage = (questions: QuestionSpec[], answers: string[][]): string | undefined => {
  try {
    questions.forEach((spec, index) => answerValueOf(spec, answers[index] ?? []));
    return undefined;
  } catch (failure) {
    return (failure as Error).message;
  }
};

interface QuestionFieldProps {
  spec: QuestionSpec;
  chosen: string[];
  custom: string;
  isCustom: boolean;
  onChoose: (label: string) => void;
  onCustomToggle: () => void;
  onCustom: (text: string) => void;
}

const QuestionField = ({ spec, chosen, custom, isCustom, onChoose, onCustomToggle, onCustom }: QuestionFieldProps) => (
  <div className="question-field">
    {spec.header && <div className="question-header">{spec.header}</div>}
    <div className="request-title">{spec.question}</div>
    {spec.url && <a href={spec.url} target="_blank" rel="noreferrer">{spec.url}</a>}
    <div className="request-actions">
      {optionsOf(spec).map((option) => (
        <button key={option.label} className={chosen.includes(option.label) ? "primary" : ""} title={option.description} onClick={(event) => event.detail <= 1 && onChoose(option.label)}>
          {option.label}
        </button>
      ))}
      {hasCustomChoice(spec) && <button className={isCustom ? "primary" : ""} aria-pressed={isCustom} onClick={onCustomToggle}>{CUSTOM_ANSWER_LABEL}</button>}
    </div>
    {takesText(spec) && (isCustom || !hasCustomChoice(spec)) && <input autoFocus={isCustom} type={spec.secret ? "password" : "text"} autoComplete={spec.secret ? "off" : undefined} value={custom} onChange={(event) => onCustom(event.target.value)} placeholder={placeholderOf(spec)} />}
  </div>
);

const QuestionForm = ({ questions, reply }: { questions: QuestionSpec[]; reply: Reply }) => {
  const [chosen, setChosen] = useState<string[][]>(questions.map(() => []));
  const [custom, setCustom] = useState<string[]>(questions.map(() => ""));
  const [isCustom, setIsCustom] = useState<boolean[]>(questions.map(() => false));
  const replace = <T,>(list: T[], index: number, value: T) => list.map((entry, position) => (position === index ? value : entry));
  const answersOf = (picks: string[][], customised: boolean[]) =>
    questions.map((spec, index) => {
      const typed = takesText(spec) && (customised[index] || !hasCustomChoice(spec)) ? custom[index]?.trim() : "";
      return typed ? [...(picks[index] ?? []), typed] : (picks[index] ?? []);
    });
  const needsButton = (answers: string[][], customised: boolean[]) => {
    const active = activeQuestionFlags(questions, answers);
    return customised.some(Boolean) || questions.some((spec, index) => active[index] && (spec.multiple || spec.optional || optionsOf(spec).length === 0));
  };
  const isCompleteWith = (answers: string[][]) => {
    const active = activeQuestionFlags(questions, answers);
    return answers.every((entry, index) => !active[index] || questions[index]?.optional || entry.length > 0);
  };
  const [error, setError] = useState<string>();
  const submit = (answers: string[][]) => {
    const active = activeQuestionFlags(questions, answers);
    const submitted = answers.map((entry, index) => (active[index] ? entry : []));
    const message = invalidAnswerMessage(questions, submitted);
    setError(message);
    if (!message) reply(encodeAnswers(submitted));
  };
  const finalAnswers = answersOf(chosen, isCustom);
  const active = activeQuestionFlags(questions, finalAnswers);
  const choose = (index: number, label: string) => {
    const multiple = Boolean(questions[index]?.multiple);
    const nextCustom = multiple ? isCustom : replace(isCustom, index, false);
    const picked = chosen[index] ?? [];
    const toggledPicks = replace(chosen, index, toggled(picked, label, multiple));
    const submitsOnClick = !needsButton(answersOf(replace(chosen, index, [label]), nextCustom), nextCustom);
    const nextChosen = submitsOnClick ? replace(chosen, index, [label]) : toggledPicks;
    setChosen(nextChosen);
    setIsCustom(nextCustom);
    const answers = answersOf(nextChosen, nextCustom);
    if (submitsOnClick && isCompleteWith(answers)) submit(answers);
  };
  const toggleCustom = (index: number) => {
    setIsCustom(replace(isCustom, index, !isCustom[index]));
    if (!questions[index]?.multiple) setChosen(replace(chosen, index, []));
  };
  return (
    <>
      {questions.map((spec, index) => active[index] && (
        <QuestionField key={index} spec={spec} chosen={chosen[index] ?? []} custom={custom[index] ?? ""} isCustom={isCustom[index] ?? false} onChoose={(label) => choose(index, label)} onCustomToggle={() => toggleCustom(index)} onCustom={(text) => setCustom(replace(custom, index, text))} />
      ))}
      {error && <div className="question-error" role="alert">{error}</div>}
      <div className="request-actions">
        {needsButton(finalAnswers, isCustom) && (isCustom.some(Boolean) || isCompleteWith(finalAnswers) || finalAnswers.some((entry) => entry.length > 0) || questions.some((spec, index) => active[index] && optionsOf(spec).length === 0)) && <button className="primary" disabled={!isCompleteWith(finalAnswers)} onClick={() => submit(finalAnswers)}>Answer</button>}
        <button className="danger" onClick={() => reply(REJECTED_ANSWER)}>Dismiss</button>
      </div>
    </>
  );
};

const QuestionInput = ({ reply }: { reply: Reply }) => {
  const [text, setText] = useState("");
  return (
    <div className="request-actions">
      <input value={text} onChange={(event) => setText(event.target.value)} placeholder="Your answer" />
      <button className="primary" disabled={!text.trim()} onClick={() => reply(text)}>Answer</button>
    </div>
  );
};

const ApprovalActions = ({ options, reply }: { options: string[]; reply: Reply }) => {
  const [reason, setReason] = useState("");
  return (
    <div className="request-actions">
      {options.map((option) => (
        <button key={option} className={option === "reject" ? "danger" : "primary"} onClick={() => reply(option, option === "reject" ? reason.trim() : undefined)}>{option === "once" ? "Allow once" : option === "always" ? "Always allow" : "Reject"}</button>
      ))}
      {options.includes("reject") && <input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Reason for rejecting (optional)" />}
    </div>
  );
};

const RequestBody = ({ request, reply }: { request: RequestData; reply: Reply }) => {
  if (request.kind === "approval") return <ApprovalActions options={request.options} reply={reply} />;
  if (request.questions?.length) return <QuestionForm questions={request.questions} reply={reply} />;
  return <QuestionInput reply={reply} />;
};

const RequestCard = ({ request, onAnswer }: { request: RequestData; onAnswer: AnswerRequest }) => {
  const hasQuestionForm = request.kind === "question" && Boolean(request.questions?.length);
  return (
    <div className="request-card">
      {!hasQuestionForm && <div className="request-title">{request.title}</div>}
      {request.detail && <code>{request.detail}</code>}
      <RequestBody request={request} reply={(answer, message) => void onAnswer(request.id, answer, message)} />
    </div>
  );
};

export const Requests = ({ requests, onAnswer }: { requests: RequestData[]; onAnswer: AnswerRequest }) => {
  if (requests.length === 0) return null;
  return (
    <div className="node-requests nodrag nowheel">
      {requests.map((request) => <RequestCard key={request.id} request={request} onAnswer={onAnswer} />)}
    </div>
  );
};
