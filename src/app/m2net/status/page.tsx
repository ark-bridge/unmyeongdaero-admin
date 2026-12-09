import type { ReactNode } from "react";
import { CheckCircle2, CircleSlash } from "lucide-react";
import AdminLayout from "@/components/admin/AdminLayout";
import { ErrorBox, EmptyBox, Field, PageHeader, Section, StatusBadge } from "@/components/admin/kit";
import { M2netModeBanner, m2netReady, useM2netStatus } from "@/components/admin/m2net-kit";
import { Button } from "@/components/ui/button";
import { errorText } from "@/hooks/use-api";

/** 있음/없음 - 키 값은 절대 보여 주지 않는다(서버도 true/false 만 준다) */
function Has({ ok, yes = "있음", no = "없음" }: { ok: unknown; yes?: string; no?: string }) {
  return ok
    ? <span className="inline-flex items-center gap-1 text-success"><CheckCircle2 className="h-4 w-4" />{yes}</span>
    : <span className="inline-flex items-center gap-1 text-muted-foreground"><CircleSlash className="h-4 w-4" />{no}</span>;
}

const Mono = ({ children }: { children: ReactNode }) => <span className="break-all text-[12.5px] tnum">{children || <span className="text-muted-foreground">비어 있음</span>}</span>;

/**
 * 엠투넷 연결 상태 - GET /m2net/status. 서버 환경변수(APP_M2NET_*)로 정해지는 값이라 여기서는 보기만 한다.
 * 키는 있음/없음만 보여 준다.
 */
export default function M2netStatusPage() {
  const { status, error, loading, reload } = useM2netStatus();

  return (
    <AdminLayout activeTab="m2net-status">
      <PageHeader title="엠투넷 연결 상태"
        description="서버 환경변수(APP_M2NET_*)로 정해지는 값이에요. 여기서는 확인만 하고, 바꾸려면 서버 설정을 고친 뒤 다시 띄워야 해요. 키 값은 보여 주지 않아요."
        actions={<Button variant="outline" size="sm" className="h-9" onClick={reload} disabled={loading}>새로고침</Button>} />
      <M2netModeBanner status={status} link={false} />
      {error != null && <ErrorBox error={errorText(error)} onRetry={reload} />}
      {!status && error == null && <EmptyBox loading={loading} />}

      {status && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <Section title="연결">
              <Field label="엠투넷 결제">
                {status.enabled ? <StatusBadge tone="success" dot>켜짐</StatusBadge> : <StatusBadge tone="neutral">꺼짐, 가짜 결제 모드</StatusBadge>}
                {status.enabled && !m2netReady(status) && <span className="ml-1.5 text-[12px] text-warning">빠진 설정이 있어요</span>}
              </Field>
              <Field label="CP ID"><Has ok={status.cpid} /></Field>
              <Field label="API 키"><Has ok={status.apiKey} /></Field>
              <Field label="결제 키"><Has ok={status.payKey} /></Field>
              <Field label="알림 허용 IP"><Has ok={status.notifyIps} no="없음, IP 를 따지지 않아요" /></Field>
            </Section>
          </div>
          <div>
            <Section title="주소">
              <Field label="엠투넷 API"><Mono>{status.baseUrl}</Mono></Field>
              <Field label="결제창"><Mono>{status.payBaseUrl}</Mono></Field>
              <Field label="알림 받는 곳"><span className="text-[12.5px] text-muted-foreground">손님 API <span className="tnum">/m2net/pay</span></span></Field>
            </Section>
            <Section title="동작">
              <Field label="결제 확인">엠투넷 알림을 받으면 엠투넷에 다시 물어 금액, 회원, 주문번호가 맞을 때만 결제 완료로 바꿔요.</Field>
              <Field label="환불">결제일부터 7일 안은 결제 화면에서 환불하면 엠투넷 카드 취소까지 같이 돼요. 7일이 지나면 엠투넷에 직접 요청해요.</Field>
            </Section>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
