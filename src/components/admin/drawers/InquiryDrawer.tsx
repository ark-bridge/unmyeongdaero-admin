import { useEffect, useState } from "react";
import { Lock, Send } from "lucide-react";
import { toast } from "sonner";
import { DrawerFrame, LinkText } from "@/components/admin/drawer-host";
import { ConfirmDialog, ErrorBox, Field, Section, StatusBadge } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { errorText, useApi } from "@/hooks/use-api";
import { notifyChanged, openDrawer } from "@/lib/drawer-store";
import { fmtDateTime, maskName } from "@/lib/format";
import { ANSWER_MAX, INQUIRY_STATUS, inquiryApi, type InquiryDetail } from "@/services/inquiries";

const badge = (s?: string | null) => {
  const m = INQUIRY_STATUS[String(s ?? "")];
  return m ? <StatusBadge tone={m.tone} dot>{m.label}</StatusBadge> : <StatusBadge>{s ?? "-"}</StatusBadge>;
};

/** 문의 서랍 - 질문, 회원, 관련 주문, 같은 회원의 다른 문의, 답변 쓰기와 닫기 */
export default function InquiryDrawer({ id }: { id: number }) {
  const onChanged = notifyChanged;
  const onOpen = (n: number) => openDrawer("inquiry", n);
  const d = useApi<InquiryDetail>(`/inquiries/${id}`);
  const iq = d.data?.inquiry;
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  useEffect(() => {
    setAnswer(iq?.answer ?? "");
  }, [iq?.id, iq?.answer]);

  const answered = iq?.status === "ANSWERED" || !!iq?.answer;
  const dirty = answer.trim() !== (iq?.answer ?? "").trim();

  const send = async () => {
    if (!iq || !answer.trim()) return;
    setBusy(true);
    try {
      await inquiryApi.answer(iq.id, answer.trim());
      toast.success(answered ? "답변을 고쳤어요" : "답변을 보냈어요");
      d.reload();
      onChanged();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const close = async () => {
    if (!iq) return;
    setBusy(true);
    try {
      await inquiryApi.close(iq.id);
      toast.success("문의를 닫았어요");
      setConfirmClose(false);
      d.reload();
      onChanged();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <DrawerFrame
      title={iq ? <span className="flex items-center gap-2">{badge(iq.status)}<span className="line-clamp-1">{iq.title}</span></span> : "문의"}
      description={iq ? `${iq.category ?? "-"}, ${fmtDateTime(iq.regDate)} 받음, 문의 번호 ${iq.publicId ?? iq.id}` : undefined}
      footer={
        iq ? (
          <>
            {iq.status !== "CLOSED" ? (
              <Button variant="outline" onClick={() => setConfirmClose(true)} disabled={busy}>
                <Lock className="mr-1 h-4 w-4" />닫기
              </Button>
            ) : null}
            <Button onClick={() => void send()} disabled={busy || !answer.trim() || !dirty || answer.length > ANSWER_MAX}>
              <Send className="mr-1 h-4 w-4" />
              {answered ? "답변 고치기" : "답변 보내기"}
            </Button>
          </>
        ) : undefined
      }
    >
      {d.error ? (
        <ErrorBox error={d.error} onRetry={d.reload} />
      ) : !iq ? (
        <p className="py-10 text-center text-[13px] text-muted-foreground">불러오는 중…</p>
      ) : (
        <>
          <Section title="문의 내용">
            <p className="whitespace-pre-line py-3 text-[14px] leading-relaxed">{iq.body}</p>
          </Section>

          <Section title="회원과 주문">
            <Field label="회원">
              {iq.userIdx ? (
                <LinkText onClick={() => openDrawer("user", iq.userIdx!)}>
                  {maskName(d.data?.user?.userName ?? iq.userName)} #{iq.userIdx}
                </LinkText>
              ) : "-"}
              {d.data?.user?.regDate ? <span className="ml-2 text-[12px] text-muted-foreground">가입 {fmtDateTime(d.data.user.regDate)}</span> : null}
            </Field>
            <Field label="관련 풀이">{iq.relatedTitle ?? (iq.relatedItemId ? iq.relatedItemId : "고르지 않음")}</Field>
            <Field label="주문번호">
              {iq.relatedOrderNo ? <LinkText onClick={() => openDrawer("order", iq.relatedOrderNo!)}><span className="font-mono text-[12px]">{iq.relatedOrderNo}</span></LinkText> : "-"}
            </Field>
            {iq.attachmentUrl ? (
              <Field label="첨부">
                <a href={iq.attachmentUrl} target="_blank" rel="noreferrer" className="text-primary underline">열기</a>
              </Field>
            ) : null}
          </Section>

          <Section
            title="답변"
            right={iq.answeredAt ? <span className="text-[12px] text-muted-foreground">{fmtDateTime(iq.answeredAt)}{iq.answeredByName ? `, ${iq.answeredByName}` : ""}</span> : null}
          >
            <div className="py-3">
              <Textarea
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                rows={8}
                maxLength={ANSWER_MAX}
                placeholder={"안녕하세요, 운명대로 고객센터예요.\n해요체로, 회원이 바로 할 일을 적어 주세요."}
                className="min-h-40 text-[14px] leading-relaxed"
              />
              <div className="mt-1 flex justify-between text-[12px] text-muted-foreground">
                <span>보내면 회원의 문의내역에 바로 보여요. 보낸 뒤에도 고칠 수 있어요.</span>
                <span className="tnum">{answer.length.toLocaleString()}/{ANSWER_MAX.toLocaleString()}</span>
              </div>
            </div>
          </Section>

          {d.data?.others?.length ? (
            <Section title={`이 회원의 다른 문의 ${d.data.others.length}건`}>
              <ul className="divide-y">
                {d.data.others.map((o) => (
                  <li key={o.id}>
                    <button type="button" onClick={() => onOpen(o.id)} className="flex w-full items-center gap-2 py-2.5 text-left text-[13px] hover:text-primary">
                      {badge(o.status)}
                      <span className="text-muted-foreground">{o.category}</span>
                      <span className="line-clamp-1 flex-1">{o.title}</span>
                      <span className="text-[12px] text-muted-foreground">{fmtDateTime(o.regDate)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
        </>
      )}
      <ConfirmDialog
        open={confirmClose}
        onClose={() => setConfirmClose(false)}
        title="이 문의를 닫을까요?"
        description="더 답할 일이 없는 문의만 닫아요. 회원 화면에는 답변 완료로 보여요."
        confirmText="닫기"
        busy={busy}
        onConfirm={close}
      />
    </DrawerFrame>
  );
}
