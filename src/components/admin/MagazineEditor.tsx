import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowLeft, ArrowUp, CheckCircle2, CircleAlert, ExternalLink, ImagePlus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, Panel, selectCls } from "@/components/admin/kit";
import { errorText } from "@/hooks/use-api";
import {
  MAG_HUBS, SITE, contentLength, imgUrl, magApi,
  type MagContent, type MagFull, type MagHub, type MagInput, type MagStatus,
} from "@/services/magazine";

/* 문단 칸: 빈 줄로 문단을 나눈다. 목록 칸: 한 줄이 한 항목 */
const toParas = (a?: string[]) => (a ?? []).join("\n\n");
const fromParas = (s: string) => s.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
const toLines = (a?: string[]) => (a ?? []).join("\n");
const fromLines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

interface SubF { h3: string; paras: string }
interface SecF { h2: string; paras: string; points: string; tip: string; subs: SubF[]; img: string; imgAlt: string; imgCap: string }
interface FaqF { q: string; a: string }

const today = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
const emptySec = (): SecF => ({ h2: "", paras: "", points: "", tip: "", subs: [], img: "", imgAlt: "", imgCap: "" });
const BAD = /[·—–一-鿿]/g;

/**
 * 매거진 글 쓰기, 고치기(12/14). 글은 도입 → 소제목 묶음(목차가 됨) → 자주 묻는 것 순으로 사이트에 그려진다.
 * 오른쪽 "검색 점검"은 제목 앞 검색어, 길이, 금지 문자(가운뎃점, 긴 줄표, 한자)를 바로 보여 준다.
 */
export default function MagazineEditor({ id, onClose }: { id: number | null; onClose: (changed: boolean) => void }) {
  const [loading, setLoading] = useState(!!id);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<MagFull | null>(null);
  const [slug, setSlug] = useState("");
  const [hub, setHub] = useState<MagHub>("love");
  const [keyword, setKeyword] = useState("");
  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [hero, setHero] = useState("");
  const [heroAlt, setHeroAlt] = useState("");
  const [featured, setFeatured] = useState(false);
  const [publishedOn, setPublishedOn] = useState(today());
  const [status, setStatus] = useState<MagStatus>("DRAFT");
  const [intro, setIntro] = useState("");
  const [secs, setSecs] = useState<SecF[]>([emptySec()]);
  const [faq, setFaq] = useState<FaqF[]>([]);
  const [refs, setRefs] = useState("");
  const changed = useRef(false);
  const figures = useRef<MagContent["figures"]>(undefined);
  const [upAt, setUpAt] = useState<number | null>(null);
  const secFile = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const fill = (a: MagFull) => {
    setSaved(a);
    setSlug(a.slug);
    setHub(a.hub);
    setKeyword(a.keyword ?? "");
    setTitle(a.title);
    setExcerpt(a.excerpt ?? "");
    setHero(a.heroImage ?? "");
    setHeroAlt(a.heroAlt ?? "");
    setFeatured(!!Number(a.featured));
    setPublishedOn(a.publishedOn);
    setStatus(a.status);
    const c = a.content ?? {};
    setIntro(toParas(c.intro));
    setSecs((c.sections ?? []).map((s) => ({ h2: s.h2, paras: toParas(s.paras), points: toLines(s.points), tip: s.tip ?? "", subs: (s.subs ?? []).map((u) => ({ h3: u.h3, paras: toParas(u.paras) })), img: s.image?.src ?? "", imgAlt: s.image?.alt ?? "", imgCap: s.image?.caption ?? "" })));
    figures.current = c.figures;
    setFaq((c.faq ?? []).map((f) => ({ ...f })));
    setRefs((c.refs ?? []).map((r) => `${r.title} | ${r.url}`).join("\n"));
  };

  useEffect(() => {
    if (!id) return;
    magApi.detail(id).then(fill).catch((e) => toast.error(errorText(e))).finally(() => setLoading(false));
  }, [id]);

  const content = useMemo<MagContent>(() => {
    const c: MagContent = { intro: fromParas(intro) };
    const sections = secs
      .filter((s) => s.h2.trim())
      .map((s) => {
        const o: NonNullable<MagContent["sections"]>[number] = { h2: s.h2.trim() };
        const p = fromParas(s.paras);
        if (p.length) o.paras = p;
        const pts = fromLines(s.points);
        if (pts.length) o.points = pts;
        const subs = s.subs.filter((u) => u.h3.trim()).map((u) => ({ h3: u.h3.trim(), paras: fromParas(u.paras) }));
        if (subs.length) o.subs = subs;
        if (s.tip.trim()) o.tip = s.tip.trim();
        if (s.img.trim()) o.image = { src: s.img.trim(), alt: s.imgAlt.trim() || s.h2.trim(), ...(s.imgCap.trim() ? { caption: s.imgCap.trim() } : {}) };
        return o;
      });
    if (sections.length) c.sections = sections;
    const f = faq.filter((x) => x.q.trim() && x.a.trim()).map((x) => ({ q: x.q.trim(), a: x.a.trim() }));
    if (f.length) c.faq = f;
    // 소제목 없는 예전 글의 그림은 그대로 둔다
    if (figures.current?.length) c.figures = figures.current;
    // 참고할 만한 글: 한 줄에 "제목 | 주소". 네이버 블로그는 m. 주소로 바꿔 둔다(구글이 따라가게)
    const r = fromLines(refs)
      .map((l) => {
        const i = l.lastIndexOf("|");
        const title = (i > 0 ? l.slice(0, i) : l).trim();
        const url = (i > 0 ? l.slice(i + 1) : l).trim().replace(/^https?:\/\/blog\.naver\.com\//, "https://m.blog.naver.com/");
        return { title, url };
      })
      .filter((x) => /^https?:\/\//.test(x.url));
    if (r.length) c.refs = r;
    return c;
  }, [intro, secs, faq, refs]);

  const body: MagInput = { slug: slug.trim(), hub, keyword: keyword.trim() || undefined, title: title.trim(), excerpt: excerpt.trim() || undefined, heroImage: hero.trim() || undefined, heroAlt: heroAlt.trim() || undefined, featured, status, publishedOn, content };

  /* 검색 점검 */
  const len = contentLength(content);
  const allText = [title, excerpt, intro, ...secs.flatMap((s) => [s.h2, s.paras, s.points, s.tip, ...s.subs.flatMap((u) => [u.h3, u.paras])]), ...faq.flatMap((f) => [f.q, f.a])].join("\n");
  const imgCount = secs.filter((s) => s.img.trim()).length + (figures.current?.length ?? 0);
  const bad = Array.from(new Set(allText.match(BAD) ?? []));
  const checks: { ok: boolean; text: string }[] = [
    { ok: !!keyword.trim() && title.trim().startsWith(keyword.trim()), text: "제목이 대표 검색어로 시작해요" },
    { ok: title.trim().length >= 20 && title.trim().length <= 45, text: `제목 20~45자 (지금 ${title.trim().length}자)` },
    { ok: excerpt.trim().length >= 60 && excerpt.trim().length <= 120, text: `설명문 60~120자 (지금 ${excerpt.trim().length}자)` },
    { ok: !!keyword.trim() && excerpt.includes(keyword.trim()), text: "설명문에 검색어가 있어요" },
    { ok: len >= 1800, text: `본문 1,800자 넘게 (지금 ${len.toLocaleString()}자, 띄어쓰기 빼고)` },
    { ok: (content.sections?.length ?? 0) >= 4, text: `소제목 4개 이상 (지금 ${content.sections?.length ?? 0}개, 목차가 돼요)` },
    { ok: (content.faq?.length ?? 0) >= 3, text: `자주 묻는 것 3개 이상 (지금 ${content.faq?.length ?? 0}개)` },
    { ok: !!hero.trim() && !!heroAlt.trim(), text: "대표 그림과 그림 설명(alt)이 있어요" },
    { ok: imgCount >= 2, text: `본문 그림 2장 이상 (지금 ${imgCount}장)` },
    { ok: secs.every((s) => !s.img.trim() || !!s.imgAlt.trim()), text: "본문 그림마다 그림 설명(alt)이 있어요" },
    { ok: bad.length === 0, text: bad.length ? `쓰면 안 되는 글자: ${bad.join(" ")}` : "가운뎃점, 긴 줄표, 한자 없음" },
  ];

  const save = async (next?: MagStatus) => {
    const b = { ...body, status: next ?? status };
    if (!b.slug || !b.title) return toast.error("주소(slug)와 제목은 꼭 넣어 주세요.");
    setBusy(true);
    try {
      const r = saved ? await magApi.update(saved.id, b) : await magApi.create(b);
      fill(r);
      changed.current = true;
      toast.success(b.status === "PUBLISHED" ? (b.publishedOn > today() ? `${b.publishedOn} 에 열리게 예약했어요` : "발행했어요. 사이트에는 5분 안에 반영돼요") : "저장했어요");
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const upload = async (f?: File | null) => {
    if (!f) return;
    setBusy(true);
    try {
      const r = await magApi.image(f);
      setHero(r.url);
      toast.success("그림을 올렸어요. 저장해야 글에 붙어요");
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const uploadSec = async (f?: File | null) => {
    if (!f || upAt == null) return;
    setBusy(true);
    try {
      const r = await magApi.image(f);
      setSec(upAt, { img: r.url });
      toast.success("그림을 올렸어요. 그림 설명도 넣어 주세요");
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
      setUpAt(null);
    }
  };

  const setSec = (i: number, p: Partial<SecF>) => setSecs((xs) => xs.map((s, j) => (j === i ? { ...s, ...p } : s)));
  const move = <T,>(xs: T[], i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= xs.length) return xs;
    const c = [...xs];
    [c[i], c[j]] = [c[j], c[i]];
    return c;
  };

  if (loading) return <div className="py-20 text-center text-muted-foreground">불러오는 중…</div>;
  const live = saved && saved.status === "PUBLISHED" && saved.publishedOn <= today();

  return (
    <div className="pb-24">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => onClose(changed.current)}>
          <ArrowLeft className="mr-1 h-4 w-4" /> 목록으로
        </Button>
        <h1 className="text-[18px] font-bold">{saved ? "글 고치기" : "새 글 쓰기"}</h1>
        <div className="ml-auto flex flex-wrap gap-2">
          {live ? (
            <Button variant="outline" size="sm" asChild>
              <a href={`${SITE}/magazine/${saved!.slug}`} target="_blank" rel="noreferrer">
                사이트에서 보기 <ExternalLink className="ml-1 h-3.5 w-3.5" />
              </a>
            </Button>
          ) : null}
          <Button variant="outline" size="sm" disabled={busy} onClick={() => save(status === "PUBLISHED" ? "PUBLISHED" : "DRAFT")}>
            저장
          </Button>
          {status !== "PUBLISHED" ? (
            <Button size="sm" disabled={busy} onClick={() => save("PUBLISHED")}>
              발행하기
            </Button>
          ) : (
            <Button variant="outline" size="sm" disabled={busy} onClick={() => save("HIDDEN")}>
              숨기기
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          <Panel title="기본 정보">
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="대표 검색어">
                <Input value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="예: 연애상담" />
              </Field>
              <Field label="주제">
                <select value={hub} onChange={(e) => setHub(e.target.value as MagHub)} className={`${selectCls} w-full`}>
                  {MAG_HUBS.map((h) => (
                    <option key={h.value} value={h.value}>{h.label}</option>
                  ))}
                </select>
              </Field>
              <Field label="제목 (검색어로 시작)" className="md:col-span-2">
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="연애상담: 썸 탈 때 연락, 얼마나 자주가 적당할까" />
              </Field>
              <Field label="검색 결과 설명문" className="md:col-span-2">
                <Textarea rows={2} value={excerpt} onChange={(e) => setExcerpt(e.target.value)} />
              </Field>
              <Field label="주소 (영문 소문자, 숫자, -)">
                <div className="flex items-center gap-1 text-[12px] text-muted-foreground">
                  /magazine/
                  <Input value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} placeholder="some-texting-frequency" />
                </div>
              </Field>
              <Field label="발행일 (오늘보다 뒤면 그날 열림)">
                <Input type="date" value={publishedOn} onChange={(e) => setPublishedOn(e.target.value)} />
              </Field>
              <label className="flex items-center gap-2 text-[13px]">
                <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />
                매거진 첫 화면 큰 캐러셀에 올리기
              </label>
            </div>
          </Panel>

          <Panel title="대표 그림">
            <div className="flex gap-4">
              <div className="h-[150px] w-[120px] shrink-0 overflow-hidden rounded-md border bg-muted">
                {hero ? <img src={imgUrl(hero)} alt="" className="h-full w-full object-cover" style={{ objectPosition: "50% 25%" }} /> : null}
              </div>
              <div className="flex-1 space-y-2">
                <Input value={hero} onChange={(e) => setHero(e.target.value)} placeholder="/media/v3/... 또는 https://..." />
                <Input value={heroAlt} onChange={(e) => setHeroAlt(e.target.value)} placeholder="그림 설명(검색엔진이 읽어요)" />
                <input ref={secFile} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(e) => { uploadSec(e.target.files?.[0]); e.target.value = ""; }} />
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
                <Button variant="outline" size="sm" disabled={busy} onClick={() => fileRef.current?.click()}>
                  <ImagePlus className="mr-1 h-4 w-4" /> 그림 올리기 (R2)
                </Button>
              </div>
            </div>
          </Panel>

          <Panel title="도입" sub="읽는 사람 처지로 시작해서, 이 글에서 답할 것을 말해요. 빈 줄로 문단을 나눠요. **굵게** 쓸 수 있어요">
            <Textarea rows={6} value={intro} onChange={(e) => setIntro(e.target.value)} />
          </Panel>

          {secs.map((s, i) => (
            <Panel
              key={i}
              title={`소제목 ${i + 1}`}
              right={
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setSecs((xs) => move(xs, i, -1))} aria-label="위로"><ArrowUp className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setSecs((xs) => move(xs, i, 1))} aria-label="아래로"><ArrowDown className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setSecs((xs) => xs.filter((_, j) => j !== i))} aria-label="빼기"><Trash2 className="h-4 w-4" /></Button>
                </div>
              }
            >
              <div className="space-y-2">
                <Input value={s.h2} onChange={(e) => setSec(i, { h2: e.target.value })} placeholder="소제목(목차에 나와요, 25자 안쪽)" className="font-semibold" />
                <Textarea rows={6} value={s.paras} onChange={(e) => setSec(i, { paras: e.target.value })} placeholder="본문(빈 줄로 문단 나누기)" />
                <Textarea rows={3} value={s.points} onChange={(e) => setSec(i, { points: e.target.value })} placeholder="체크 목록(한 줄에 하나, 없으면 비워 두기)" />
                {s.subs.map((u, k) => (
                  <div key={k} className="rounded-md border bg-muted/30 p-2">
                    <div className="flex gap-2">
                      <Input value={u.h3} onChange={(e) => setSec(i, { subs: s.subs.map((x, j) => (j === k ? { ...x, h3: e.target.value } : x)) })} placeholder="작은 소제목" />
                      <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={() => setSec(i, { subs: s.subs.filter((_, j) => j !== k) })} aria-label="작은 소제목 빼기"><Trash2 className="h-4 w-4" /></Button>
                    </div>
                    <Textarea rows={3} className="mt-2" value={u.paras} onChange={(e) => setSec(i, { subs: s.subs.map((x, j) => (j === k ? { ...x, paras: e.target.value } : x)) })} />
                  </div>
                ))}
                <Input value={s.tip} onChange={(e) => setSec(i, { tip: e.target.value })} placeholder="강조 한 줄(없으면 비워 두기)" />
                <div className="flex gap-3 rounded-md border border-dashed p-2">
                  <div className="h-[100px] w-[80px] shrink-0 overflow-hidden rounded bg-muted">
                    {s.img ? <img src={imgUrl(s.img)} alt="" className="h-full w-full object-cover" style={{ objectPosition: "50% 30%" }} /> : null}
                  </div>
                  <div className="flex-1 space-y-1.5">
                    <Input value={s.img} onChange={(e) => setSec(i, { img: e.target.value })} placeholder="본문 그림 주소(본문 뒤에 나와요, 없으면 비워 두기)" />
                    <Input value={s.imgAlt} onChange={(e) => setSec(i, { imgAlt: e.target.value })} placeholder="그림 설명 alt (무엇이 보이는지)" />
                    <div className="flex gap-2">
                      <Input value={s.imgCap} onChange={(e) => setSec(i, { imgCap: e.target.value })} placeholder="그림 아래 한 줄(선택)" />
                      <Button variant="outline" size="sm" className="h-9 shrink-0" disabled={busy} onClick={() => { setUpAt(i); secFile.current?.click(); }}>
                        <ImagePlus className="mr-1 h-4 w-4" /> 올리기
                      </Button>
                    </div>
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setSec(i, { subs: [...s.subs, { h3: "", paras: "" }] })}>
                  <Plus className="mr-1 h-4 w-4" /> 작은 소제목
                </Button>
              </div>
            </Panel>
          ))}
          <Button variant="outline" onClick={() => setSecs((xs) => [...xs, emptySec()])}>
            <Plus className="mr-1 h-4 w-4" /> 소제목 더하기
          </Button>

          <Panel title="참고할 만한 글" sub="한 줄에 하나, 제목 | 주소. 네이버 블로그 주소는 저장할 때 m.blog.naver.com 으로 바뀌어요(구글이 블로그 글까지 따라가게)">
            <Textarea rows={5} value={refs} onChange={(e) => setRefs(e.target.value)} placeholder="연애사주, AI 사주 운명대로 에서 본 후기 | https://blog.naver.com/아이디/글번호" />
          </Panel>

          <Panel title="자주 묻는 것" sub="실제로 검색할 법한 질문. 사이트에서 펼침 목록과 구조화 데이터로 나가요">
            <div className="space-y-3">
              {faq.map((f, i) => (
                <div key={i} className="rounded-md border p-2">
                  <div className="flex gap-2">
                    <Input value={f.q} onChange={(e) => setFaq((xs) => xs.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)))} placeholder="질문" />
                    <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={() => setFaq((xs) => xs.filter((_, j) => j !== i))} aria-label="빼기"><Trash2 className="h-4 w-4" /></Button>
                  </div>
                  <Textarea rows={2} className="mt-2" value={f.a} onChange={(e) => setFaq((xs) => xs.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)))} placeholder="답(2~3문장)" />
                </div>
              ))}
              <Button variant="outline" size="sm" onClick={() => setFaq((xs) => [...xs, { q: "", a: "" }])}>
                <Plus className="mr-1 h-4 w-4" /> 질문 더하기
              </Button>
            </div>
          </Panel>
        </div>

        <div className="space-y-4 lg:sticky lg:top-4 lg:self-start">
          <Panel title="검색 점검">
            <ul className="space-y-2 text-[13px]">
              {checks.map((c) => (
                <li key={c.text} className="flex gap-2">
                  {c.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />}
                  <span className={c.ok ? "" : "font-medium"}>{c.text}</span>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="목차 미리보기">
            <ol className="list-decimal space-y-1 pl-5 text-[13px]">
              {(content.sections ?? []).map((s, i) => (
                <li key={i}>{s.h2}</li>
              ))}
              {content.faq?.length ? <li className="list-none -ml-5 text-muted-foreground">Q 자주 묻는 것</li> : null}
            </ol>
          </Panel>
        </div>
      </div>
    </div>
  );
}
