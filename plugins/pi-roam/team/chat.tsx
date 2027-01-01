import {route} from "./routes.ts";
import {useEffect,useRef,useState} from "react";
import type {SessionId} from "@earendil-works/pi-roam/v1";
import {idOf} from "@earendil-works/pi-roam/v1";
import {SkillsKind} from "@earendil-works/pi-roam/v1/prompt";
import {useAction,useHeld,useThing,useThings,useWorkspace} from "@earendil-works/pi-roam/v1/web";
import type {ComposerButtonProps} from "@earendil-works/pi-roam/v1/web/transcript";
import type {Task,Flow,Artifact} from "./execution.ts";
import type {Command} from "./tasks.ts";
import {Management} from "./plugin.ts";

type Draft={id:string;goal:string;criteria:string;flow:Flow;product:boolean;guide?:boolean;openSpec?:boolean;proposals?:string;questions?:string};
type Card={queue?:{id:string;goal:string;source:string;step:string;status:string;questions:string[]}[];intent?:import("./actions.ts").Intent & {url?:string};main:string;projectId:string;revision:number;task?:Task;proposal?:Draft;manual:boolean;unavailable?:boolean;
  native:{disabled:boolean;local:boolean;user?:boolean;project?:boolean};
  capability?:{diagnostic:string;folder:string;digest?:string;branch?:string;base?:string;paths?:string[]};canApprove:boolean;
  recovery?:string;
  suggestion?:{task:string;version:number;question:string;kind:string;comment:string};
  report?:{ownerWaitMs:number;ownerDecisions:number;state:string;criteria:string;risks:string[];next:string}};
const names:Record<string,string>={brief:"Product Brief",requirements:"Требования",design:"Архитектура","test-plan":"План тестирования",
  specification:"Предложение и спецификации OpenSpec",checklist:"План реализации",implementation:"Разработка",review:"Проверка кода",qa:"Отчёт QA",evaluation:"Оценка результата",
  guide:"Черновик документации",discovery:"Анализ документации",research:"Исследование рынка"};
const roleNames:Record<string,string>={brief:"Product Owner",requirements:"Analyst",design:"Architect",specification:"Architect",checklist:"Architect",implementation:"Developer",qa:"QA Tester",
  "test-plan":"QA Planner",review:"Code Reviewer",research:"Product Owner",evaluation:"Product Owner",guide:"Developer",discovery:"Analyst"};
const panel={font:"14px/1.4 system-ui",border:"1px solid #87909c88",borderRadius:14,padding:"9px 11px",
  width:"min(640px, calc(100vw - 32px))",maxWidth:"100%",minWidth:0,boxSizing:"border-box",overflowWrap:"anywhere",
  whiteSpace:"normal",textAlign:"left",maxHeight:"48dvh",overflow:"auto",overscrollBehavior:"contain"} as const;
const button={font:"inherit",cursor:"pointer",minHeight:39,padding:"7px 10px",margin:"3px 4px 3px 0",
  borderRadius:9,color:"inherit",background:"#87909c18",border:"1px solid #87909c88",whiteSpace:"normal",maxWidth:"100%"} as const;
const primary={...button,background:"#17604d",color:"white"};
const field={display:"block",width:"100%",font:"16px/1.35 system-ui",padding:7,boxSizing:"border-box",
  border:"1px solid #87909c",borderRadius:8,background:"transparent",color:"inherit"} as const;
const text={whiteSpace:"pre-wrap",overflowWrap:"anywhere",font:"14px/1.55 system-ui"} as const;
export function Chat({where}:ComposerButtonProps){
  return where.session && where.conversation?<Current key={where.session+":"+where.conversation} session={where.session} conversation={where.conversation}/>:null;
}
function Current({session,conversation}:{session:SessionId;conversation:string}){
  const access=useHeld(Management,{session},[]);
  const held=access.kind==="ready"?access.held:undefined;
  const api=held?.can.configure;
  const read=useAction(held),write=useAction(held);
  const [card,set]=useState<Card>();
  const [error,fail]=useState("");
  const [tick,wake]=useState(0);
  const serial=useRef(0);
  useEffect(()=>{
    if(!api || write.pending) return;
    let live=true,timer:ReturnType<typeof setTimeout>;
    async function poll(){
      const n=++serial.current;
      const result=await read.run(c=>api!.execution({action:"card",version:0},c));
      if(!live) return;
      if(n===serial.current && result.kind==="done") set(JSON.parse(result.value));
      if(result.kind==="failed") set(undefined);
      timer=setTimeout(poll,1200);
    }
    void poll();
    return ()=>{live=false;clearTimeout(timer)};
  },[api,read.run,write.pending,tick]);
  if(!api || !card || card.main!==conversation || card.unavailable || !card.proposal && !card.task && !card.intent) return null;
  const github=(confirm:boolean)=>{
    if(!card.intent) return;
    const id=card.intent.id;
    fail("");serial.current++;
    void write.run(c=>api.issueChange({id,confirm},c)).then(result=>{
      if(result.kind==="failed") fail(result.error);
      wake(n=>n+1);
    });
  };
  const intent=card.intent;
  const send=(cmd:Omit<Command,"version">)=>{
    serial.current++;fail("");
    void write.run(c=>api.execution({...cmd,projectId:card.projectId,version:card.revision},c)).then(result=>{
      if(result.kind==="failed") fail(result.error);
      wake(n=>n+1);
    });
  };
  return <section className="ac-chat" style={panel} aria-label="AgentCraft" onMouseDown={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>

    {error && <p role="alert">{error}</p>}
    <fieldset disabled={write.pending} style={{padding:0,margin:0,border:0,minWidth:0}}>
      {intent && <div>
        <strong>GitHub · {intent.repository} {intent.change.number && "#"+intent.change.number}</strong>
        {intent.url?<p><a href={intent.url} target="_blank" rel="noreferrer">Результат на GitHub</a></p>:<>
          <p>{{create:"Создать задачу",comment:"Добавить комментарий",labels:"Заменить все метки",assign:"Заменить исполнителей"}[intent.change.operation]}</p>
          <div style={text}>{intent.change.title} {intent.change.text} {intent.change.values?.join(", ")}</div>
          <button type="button" style={primary} onClick={()=>github(true)}>Подтвердить изменение в GitHub</button>
        </>}
        <button type="button" style={button} onClick={()=>github(false)}>{intent.url?"Закрыть":"Отменить"}</button>
      </div>}
      {!intent && card.task?.issueRules?.map((row,index)=>row.at===(card.task?.status==="DONE"?"accepted":"start") && card.task?.status!=="CANCELLED" &&
        <button style={button} key={index} onClick={()=>void write.run(c=>api.milestone({task:card.task!.id,index,version:card.revision},c)).then(r=>{
          if(r.kind==="failed") fail(r.error);wake(n=>n+1);
        })}>GitHub · {row.operation} · {row.values.join(", ")} · Предпросмотр</button>)}
      {card.proposal?<Proposal key={card.proposal.id} session={session} card={card} send={send}/>:
        card.task && <Progress key={card.task.id} card={card} send={send}/>}
    </fieldset>
  </section>;
}
type Props={card:Card;send:(cmd:Omit<Command,"version">)=>void};
function Proposal({session,card,send}:Props & {session:SessionId}){
  const proposal=card.proposal!;
  const [draft,edit]=useState(proposal);
  const [editing,change]=useState(false);
  const [autonomous,auto]=useState(false);
  const [rule,setRule]=useState("");
  const [limit,setLimit]=useState(5);
  const [steps,setSteps]=useState<string[]>([]);
  const [excluded,exclude]=useState("");
  const [confirm,ask]=useState(false);
  const workspace=useWorkspace(session,["info"]);
  const list=useThings(session,{kind:SkillsKind,from:"here"});
  const row=list.kind==="ready"?list.rows[0]:undefined;
  const skill=useThing(SkillsKind,session,row?idOf(SkillsKind,row):undefined,["user","project"]);
  const update=useAction();
  const native=card.native;
  const scope=route(draft);
  const title=draft.flow==="market-research"?"Исследование рынка":draft.flow==="documentation-only"?"Документация":"Разработка";
  const result=draft.flow==="market-research"?(draft.product?"Сравнение альтернатив и Product Brief":"Сравнение альтернатив со ссылками на источники"):
    draft.flow==="documentation-only"?(draft.guide?"Черновик инструкции для ручного применения":"Анализ материалов для документации"):"Изменения кода, ревью и результаты тестирования";
  const allowed=steps.filter(step=>scope.includes(step));
  return <>
    <strong>AgentCraft · Черновик · {title}{draft.flow==="bug-fix"?" · Исправление ошибки":""}</strong>
    <p style={{margin:"6px 0"}}>{draft.goal}</p>
    <details><summary style={{padding:"7px 0",cursor:"pointer"}}>Цель и критерии</summary>{draft.criteria}</details>
    <details><summary style={{padding:"7px 0",cursor:"pointer"}}>Этапы и результат · {scope.length}</summary>
      <p>{result}</p>
      <ol>{scope.map(step=><li key={step}>{roleNames[step]} · {names[step]}</li>)}</ol>
      <p>{scope.includes("implementation")?"Разработка требует настроенного runner. Документы нужно согласовать лично. Публикация отключена.":
        "Только чтение. После работы агента потребуется независимая проверка человеком. Разработка не запускается."}</p>
    </details>
    {draft.proposals && <p style={{margin:"6px 0"}}>Предложено · {draft.proposals}</p>}
    {draft.questions && <p style={{margin:"6px 0"}}>Открытые вопросы · {draft.questions}</p>}
    {editing && <>
      <label style={{display:"block",margin:"5px 0"}}>Цель<textarea style={field} value={draft.goal} onChange={e=>edit({...draft,goal:e.target.value})}/></label>
      <label style={{display:"block",margin:"5px 0"}}>Критерии для запуска<textarea style={field} value={draft.criteria} onChange={e=>edit({...draft,criteria:e.target.value})}/></label>
      <label style={{display:"block",margin:"5px 0"}}>Сценарий<select style={button} value={draft.flow} onChange={e=>edit({...draft,flow:e.target.value as Flow,guide:false,openSpec:false,product:e.target.value==="feature"})}>
        {["feature","bug-fix","documentation-only","market-research"].map(f=><option key={f}>{f}</option>)}</select></label>
      {(draft.flow==="feature" || draft.flow==="market-research") && <label style={{display:"block",margin:"5px 0"}}><input type="checkbox" checked={draft.product} onChange={e=>edit({...draft,product:e.target.checked})}/>Product Brief</label>}
      {draft.flow==="documentation-only" && <label><input type="checkbox" checked={!!draft.guide} onChange={e=>edit({...draft,guide:e.target.checked})}/>Подготовить черновик README или технической инструкции</label>}
      {["feature","bug-fix"].includes(draft.flow) && <label style={{display:"block"}}><input type="checkbox" checked={!!draft.openSpec} onChange={e=>edit({...draft,openSpec:e.target.checked})}/>OpenSpec · подготовить документы без записи файлов</label>}
    </>}
    {["feature","bug-fix"].includes(draft.flow)?<p style={{margin:"6px 0"}}>{card.capability?.diagnostic.startsWith("Local verifier")?
      "Локальная разработка · "+card.capability.folder+" · "+card.capability.branch+" · "+card.capability.base+" · "+card.capability.paths?.join(", "):"Подготовим документы. Для разработки потребуется runner."}</p>:
      <p style={{margin:"6px 0"}}>После исследования или анализа потребуется участие человека.</p>}
    <select style={button} aria-label="Режим" value={autonomous?"AUTONOMOUS":"SUPERVISED"} onChange={e=>auto(e.target.value==="AUTONOMOUS")}>
      <option>SUPERVISED</option><option>AUTONOMOUS</option></select>
    {autonomous && <div>
      <p style={{margin:"6px 0"}}>Разрешить уточнения на выбранных этапах. Личные согласования остаются за вами.</p>
      {scope.map(step=><label key={step}><input type="checkbox" checked={allowed.includes(step)}
        onChange={e=>setSteps(e.target.checked?[...steps,step]:steps.filter(x=>x!==step))}/>{names[step]}</label>)}
      <label style={{display:"block",margin:"5px 0"}}>Правило<textarea style={field} value={rule} onChange={e=>setRule(e.target.value)}/></label>
      <label style={{display:"block",margin:"5px 0"}}>Только для человека, по одному варианту на строку<textarea style={field} value={excluded} onChange={e=>exclude(e.target.value)}/></label>
      <label style={{display:"block",margin:"5px 0"}}>Лимит<input style={field} type="number" min={1} max={50} value={limit} onChange={e=>setLimit(Number(e.target.value))}/></label>
    </div>}
    {card.manual?<p style={{margin:"6px 0"}}>В сессии есть ручная команда. Сохраните её и откройте чистую сессию проекта.</p>:!native.disabled && <div>
      <p style={{margin:"6px 0"}}>Нужно отключить Home и Project Skills только в этой сессии, включая основной чат. Восстановление вручную. Источник · {native.local?"локальный":"унаследованный"}</p>
      {update.error && <p role="alert">{update.error}</p>}
      <button style={button} type="button" disabled={update.pending || list.kind!=="ready"} onClick={()=>{
        if(!confirm){ask(true);return}
        void update.run(async c=>{
          const input={user:false,project:false};
          if(!row && !native.local && workspace.kind==="ready" && workspace.held.can.make)
            return void await workspace.held.can.make.makeThing({kind:SkillsKind.name,name:"Skills",input},c);
          if(!native.local || skill.kind!=="ready" || !skill.held.can.edit ||
            native.user!==skill.held.data.user || native.project!==skill.held.data.project) throw Error("Проверьте настройки сессии");
          await skill.held.can.edit.set(input,c);
        });
      }}>{confirm?"Подтвердить отключение":"Настроить Skills"}</button>
    </div>}
    <div><button style={primary} type="button" disabled={!draft.goal.trim() || !draft.criteria.trim() || card.manual || !native.disabled ||
      autonomous && (!allowed.length || !rule.trim() || !Number.isInteger(limit) || limit<1 || limit>50)}
      onClick={()=>send({action:"start",draftId:draft.id,flow:draft.flow,product:draft.product,guide:draft.guide,openSpec:draft.openSpec,goal:draft.goal,criteria:draft.criteria,
        mode:autonomous?"AUTONOMOUS":"SUPERVISED",...autonomous && {delegation:{steps:allowed,limit,grounds:rule,excluded:excluded.split("\n").filter(x=>x.trim())}}})}>Запустить</button>
    <button style={button} type="button" onClick={()=>change(!editing)}>{editing?"Готово":"Изменить"}</button>
    <button style={button} type="button" onClick={()=>send({action:"dismiss",draftId:draft.id})}>Отменить черновик</button></div>
  </>;
}
function difference(old:string,body:string){
  const before=old.split("\n"),after=body.split("\n");
  const missing=(lines:string[],other:string[])=>{
    const counts=new Map<string,number>();
    for(const s of other) counts.set(s,(counts.get(s)??0)+1);
    return lines.filter(s=>{
      const n=counts.get(s)??0;
      if(n) counts.set(s,n-1);
      return !n;
    });
  };
  return [...missing(before,after).map(s=>"− "+s),...missing(after,before).map(s=>"+ "+s)].join("\n") ||
    (old===body?"Без изменений":"Изменён порядок строк");
}
function Document({title,body}:{title:string;body:string}){
  const ref=useRef<HTMLDialogElement>(null);
  return <><button style={button} type="button" onClick={()=>ref.current?.showModal()}>{title}</button>
    <dialog style={{...panel,width:"min(700px, 94vw)",maxHeight:"85dvh",overflow:"hidden",margin:"auto",background:"Canvas",color:"CanvasText"}} ref={ref} aria-label={title}>
      <header style={{textAlign:"right"}}><button type="button" style={button} onClick={()=>ref.current?.close()}>Закрыть</button></header>
      <pre data-scroll-body="" tabIndex={0} style={{...text,margin:0,maxHeight:"calc(85dvh - 78px)",overflow:"auto",overscrollBehavior:"contain"}}>{body}</pre>
    </dialog></>;
}
function Evidence({rows}:{rows:Artifact[]}){
  return <details><summary style={{padding:"7px 0",cursor:"pointer"}}>История проверок ({rows.length})</summary>
    {rows.map(a=><div key={a.revision}>Попытка {a.attempt} · {a.digest.slice(0,8)}
      {a.gates.map(g=><pre style={text} key={g.id}>{g.id} · {g.result} · {g.log}</pre>)}
      {a.returnReason && <p style={{margin:"6px 0"}}>Причина возврата · {a.returnReason}</p>}
      <Document title={"Версия "+a.attempt} body={a.body}/>
    </div>)}
  </details>;
}
function Workflow({task,status}:{task:Task;status:string}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [selected,select]=useState(task.index);
  const step=task.steps[selected];
  const artifact=task.artifacts.findLast(a=>a.step===step);
  const questions=task.questions.filter(q=>q.step===step && !q.obsolete);
  const old=task.superseded?.filter(a=>a.step===step)??[];
  const state=(index:number)=>index<task.index || task.status==="DONE"?"✓ Завершено":
    index>task.index?task.status==="CANCELLED"?"Не запускался":"○ Впереди":
    (task.status==="BLOCKED"?"⛔ ":task.status==="WAITING_FOR_HUMAN"?"? ":"● ")+status;
  return <>
    <button type="button" style={button} aria-haspopup="dialog" onClick={()=>{select(task.index);dialog.current?.showModal()}}>
      Схема работы · {task.index+1}/{task.steps.length}
    </button>
    <dialog ref={dialog} aria-label="Схема работы" style={{...panel,width:"min(680px,94vw)",maxHeight:"85dvh",overflow:"hidden",margin:"auto",background:"Canvas",color:"CanvasText"}}>
      <header style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><strong>Схема работы</strong>
        <button type="button" style={button} onClick={()=>dialog.current?.close()}>Закрыть</button></header>
      <div data-scroll-body="" style={{maxHeight:"calc(85dvh - 78px)",overflow:"auto",overscrollBehavior:"contain"}}>
        <nav aria-label="Этапы" style={{display:"flex",alignItems:"center",flexWrap:"wrap",gap:3}}>
          {task.steps.map((id,i)=><div key={id} style={{display:"flex",alignItems:"center",maxWidth:"100%"}}>
            {i>0 && <span aria-hidden="true">→</span>}
            <button type="button" aria-current={i===task.index?"step":undefined} aria-pressed={i===selected}
              style={{...button,...i===task.index?primary:{},outline:i===selected?"2px solid #498cc8":undefined,margin:4}}
              onClick={()=>select(i)}>{i+1}. {names[id]}<br/><small>{state(i)}</small></button>
          </div>)}
        </nav>
        <section aria-live="polite">
          <h3>{roleNames[step]} · {names[step]}</h3>
          <p>{state(selected)}{selected===task.index?" · попытка "+task.attempt:artifact?" · попытка "+artifact.attempt:""}</p>
          {task.reason && selected===task.index && <p>{task.reason}</p>}
          {old.length>0 && <p>Предыдущих версий · {old.length}</p>}
          {questions.map(q=><p key={q.id}>{q.author==="gate"?"Решение по документу":q.text} · {q.answer?.value??"Ожидает ответа"}</p>)}
          {artifact?.gates.map(g=><p key={g.id}>{g.id} · {g.result}</p>)}
          {artifact && <Document title="Результат этапа" body={artifact.body}/>}
        </section>
      </div>
    </dialog>
  </>;
}

function runnerHint(message:string){
  if(message.includes("No local runner")) return "Нет настроек runner для этого проекта. Добавьте файл политики проверок.";
  if(message.includes("verifier executable")) return "Изменился скрипт проверок. Проверьте исполняемый файл и согласованную контрольную сумму SHA-256.";
  if(message.includes("remote base changed")) return "Базовая ветка изменилась. Проверьте новый коммит и подготовьте рабочую папку на его основе.";
  if(message.includes("worktree HEAD")) return "Текущий коммит отличается от согласованного. Проверьте исходную версию рабочей папки.";
  if(message.includes("pending edits")) return "Сохраните незавершённые правки и подготовьте чистую рабочую папку.";
  if(message.includes("new runner policy")) return "Настройки runner изменились. Проверьте их перед запуском разработки.";
  if(message.includes("Review the branch")) return "Проверьте актуальные настройки runner перед запуском разработки.";
  return message;
}
function Progress({card,send}:Props){
  const t=card.task!,step=t.steps[t.index],q=t.questions.at(-1);
  const a=t.artifacts.findLast(x=>x.step===step);
  const old=t.superseded?.filter(x=>x.step===step)??[];
  const previous=old.at(-1);
  const current=q && !q.answer && !q.obsolete && q.revision===t.version && q.step===step &&
    ["WAITING_FOR_HUMAN","BLOCKED"].includes(t.status);
  const role=roleNames[step];
  const needsRunner=t.status==="BLOCKED" && t.runnerBlocked && step==="implementation";
  const preview=needsRunner && t.runnerPreview && t.runnerPreview===card.capability?.digest?card.capability:undefined;
  const status={QUEUED:"В очереди",PREPARING:"Подготовка",RUNNING:"В работе",VERIFYING:"Проверка",
    REWORK:"На доработке",WAITING_FOR_HUMAN:"Ожидает решения",PAUSED:"Пауза",DONE:"Завершено",
    CANCELLED:"Отменено",BLOCKED:preview?"Нужно разрешение на разработку":needsRunner?"Разработка не началась":"Заблокировано"}[t.status];
  const brief=t.artifacts.find(x=>x.step==="brief");
  return <>
    <small>AgentCraft · {t.id.slice(0,8)} · {t.mode} · {status}</small>
    <div role="status"><strong>{t.index+1}/{t.steps.length} · {role} · {t.status==="RUNNING"?"Готовит "+names[step]:names[step]}</strong> · попытка {t.attempt}</div>
    {card.queue && <details><summary>Очередь · {card.queue.length} · {t.batch?.policy==="pause-batch"?"Общая пауза":"Продолжать при наличии изоляции"}</summary>
      {card.queue.map(row=><p key={row.id}>{row.id.slice(0,8)} · {row.source.startsWith("chat/")?"":row.source} {row.goal} · {row.status} · {names[row.step]} {row.questions.join(" · ")}</p>)}
      <p>Одна рабочая папка. Пока текущая задача использует её, остальные ждут.</p>
    </details>}
    <Workflow key={t.id} task={t} status={status}/>
    {["QUEUED","RUNNING"].includes(t.status) && q?.answer && q.step===step && !q.obsolete &&
      <div role="status">Ответы сохранены. Работа продолжается.</div>}
    {step==="requirements" && brief && <p style={{margin:"6px 0"}}>Product Brief · версия {brief.attempt} → Analyst</p>}
    {card.recovery?<div>
      <p>Лимит автоматических исправлений остановил вашу доработку. Замечание сохранено.</p>
      <p style={text}>{t.feedback}</p>
      <button type="button" style={primary} onClick={()=>send({action:"resume",task:t.id,question:card.recovery,digest:q?.digest})}>Продолжить доработку</button>
    </div>:t.status==="BLOCKED" && !preview && t.reason && <p style={{margin:"6px 0"}}>{needsRunner?runnerHint(t.reason):t.reason}{needsRunner && " После исправления нажмите «Проверить runner»."}</p>}
    {t.status==="BLOCKED" && t.retry && <p>Откройте Manage team → Team profile, проверьте модели и нажмите Retry для этого шага.</p>}
    {current && q && <Questions key={step} card={card} send={send}/>}
    {(old.length>0 || a) && <Evidence rows={[...old,...a?[a]:[]]}/>}
    <details><summary style={{padding:"7px 0",cursor:"pointer"}}>Ход работы и решения</summary>
      <p style={{margin:"6px 0"}}>{t.goal}</p>
      {t.artifacts.map(x=><Document key={x.revision} body={x.body} title={names[x.step]+" · "+x.attempt}/>)}
      {t.questions.filter(x=>x.answer).map(x=><p key={x.id}>{x.obsolete?"Предыдущая версия · ":""}{x.author==="gate"?names[x.step]:x.text} · {x.answer?.author} · {x.answer?.value} · {x.answer?.grounds} {x.reviewRecord}</p>)}
      {previous?.returnReason && <p style={{margin:"6px 0"}}>{previous.returnReason}</p>}
    </details>
    {card.report?<details><summary style={{padding:"7px 0",cursor:"pointer"}}>Итоговый отчёт</summary><p style={{margin:"6px 0"}}>{card.report.state} · {card.report.criteria}</p>
      <p>Решений владельца · {card.report.ownerDecisions}. Ожидание ответов · {Math.round(card.report.ownerWaitMs/1000)} с.</p>
      <p style={{margin:"6px 0"}}>{card.report.risks.join(" · ")}</p><p style={{margin:"6px 0"}}>{card.report.next}</p></details>:<>
      {preview && <div>
        <p>Проверки настроены. Разрешить Developer менять файлы в ветке <strong>{preview.branch}</strong>?</p>
        <p>Папка · {preview.folder}<br/>Базовый коммит · {preview.base}<br/>Файлы для коммита · {preview.paths?.join(", ")}</p>
        <button type="button" style={primary} onClick={()=>send({action:"authorize",task:t.id,digest:preview.digest})}>Разрешить разработку</button>
      </div>}
      {t.status==="BLOCKED" && t.workspaceBlocked && <p>Проверьте рабочую папку. После успешной проверки очередь продолжится.
        <button style={button} type="button" onClick={()=>send({action:"recheck",task:t.id})}>Проверить папку и продолжить</button></p>}
      {needsRunner && <button style={button} type="button" onClick={()=>send({action:"recheck",task:t.id})}>Проверить runner</button>}
      {t.delegation && <button style={button} type="button" onClick={()=>send({action:"revoke",task:t.id})}>Отозвать полномочия</button>}
      <button style={button} type="button" onClick={()=>send({action:t.status==="PAUSED"?"resume":"pause",task:t.id})}>{t.status==="PAUSED"?"Продолжить":"Пауза"}</button>
      {(!current || q?.author!=="gate") && <button style={button} type="button" onClick={()=>send({action:"cancel",task:t.id})}>Остановить</button>}
    </>}
  </>;
}
function Questions({card,send}:Props){
  const task=card.task!;
  const pending=task.questions.filter(x=>!x.answer && !x.obsolete && x.step===task.steps[task.index]);
  const [chosen,select]=useState("");
  const pick=pending.length>1 && task.mode==="SUPERVISED";
  const q=pick?(pending.find(x=>x.id===chosen)??pending[0]):pending.at(-1);
  const heading=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    heading.current?.scrollIntoView({block:"nearest"});
  },[q?.id]);
  if(!q) return null;
  return <>
    {q.author!=="gate" && <div ref={heading} role="status" style={{padding:"5px 0"}}>
      Ожидают ответа · {pending.length}. После последнего ответа работа продолжится.
    </div>}
    {pick && <div role="group" aria-label="Выберите вопрос">
      {pending.map((x,i)=><button type="button" key={x.id} aria-pressed={x.id===q.id}
        style={{...button,background:x.id===q.id?"#17604d":"#87909c18",color:x.id===q.id?"white":"inherit"}}
        onClick={()=>select(x.id)}>Вопрос {i+1}</button>)}
    </div>}
    {(pick?pending:[q]).map(item=><div key={item.id} hidden={item!==q}>
      <Decision q={item} grouped={pick} card={card} send={send}/>
    </div>)}
  </>;
}
function Decision({card,send,q,grouped}:Props & {q:Task["questions"][number];grouped:boolean}){
  const t=card.task!,a=t.artifacts.at(-1);
  const prior=t.superseded?.findLast(x=>x.step===q.step);
  const hint=card.suggestion;
  const suggestion=hint?.task===t.id && hint.question===q.id && hint.version===t.version?hint:undefined;
  const [basis,setBasis]=useState<string>();
  const [response,setResponse]=useState<string>();
  const gate=q.author==="gate";
  const [record,setRecord]=useState("");
  const handoff=gate && t.index===t.steps.length-1 && ["market-research","documentation-only"].includes(t.flow);
  const grounds=basis??(gate?suggestion?.comment:undefined)??"";
  const value=response??(!gate?suggestion?.comment:undefined)??"";
  const answer=(input:{answer:string}|{gate:Command["gate"]})=>send({action:"answer",question:q.id,task:t.id,digest:q.digest,grounds,...handoff && {reviewRecord:record},...input});
  if(q.consulting) return <p style={{margin:"6px 0"}}>Главный агент рассматривает вопрос · {q.text}</p>;
  return <>
    {gate && a?<><p style={{margin:"6px 0"}}><strong>{names[q.step]} · версия {a.attempt} · нужно ваше решение</strong></p>
      <p style={{margin:"6px 0"}}>{card.canApprove?(a.gates.length?"Проверка пройдена · PASS · попытка "+a.attempt:"Личное согласование"):"Нет подтверждения текущей проверки"}</p>
      <Document body={a.body} title="Открыть документ"/>
      {handoff && <label>{t.flow==="market-research"?"Укажите итоговый материал, кто независимо проверил исследование и какие были возражения":"Укажите версию документа, кто его прочитал, результаты проверки ссылок и примеров. Файлы применяются вручную."}
        <textarea style={field} value={record} onChange={e=>setRecord(e.target.value)}/></label>}
      {prior && <Document body={difference(prior.body,a.body)} title="Изменения"/>}
    </>:<>
      <p style={{margin:"6px 0"}}><strong>{q.text}</strong></p><p style={{margin:"6px 0"}}>{q.consequences}</p>
      {q.recommendation && <p style={{margin:"6px 0"}}>Рекомендация исполнителя · {q.recommendation}</p>}
      {q.advice && <p style={{margin:"6px 0"}}>Рекомендация оркестратора · {q.advice}</p>}
      {t.mode==="SUPERVISED" && !grouped && !q.advice && <button style={button} type="button" disabled={q.advising}
        onClick={()=>send({action:"recommend",task:t.id,question:q.id})}>Запросить рекомендацию</button>}
      <label style={{display:"block",margin:"5px 0"}}>Свой ответ<textarea style={field} rows={1} value={value} onChange={e=>setResponse(e.target.value)}/></label>
    </>}
    <label style={{display:"block",margin:"5px 0"}}>Основание или замечание<textarea style={field} rows={1} value={grounds} onChange={e=>setBasis(e.target.value)}/></label>
    {gate?<div>{(["Approve","Rework","Stop"] as const).map((v,i)=>
      <button style={v===(suggestion?.kind??"Approve")?primary:button} type="button" key={v}
        disabled={!grounds.trim() || v==="Approve" && (!card.canApprove || handoff && !record.trim())} onClick={()=>answer({gate:v})}>
        {["Согласовать","Вернуть на доработку","Остановить"][i]}</button>)}</div>:
      <div>{q.options.map((x,i)=><button style={button} type="button" key={i} disabled={!grounds.trim()} onClick={()=>answer({answer:x})}>{x}</button>)}
        <button style={primary} type="button" disabled={!grounds.trim() || !value.trim()} onClick={()=>answer({answer:value})}>Ответить</button></div>}
  </>;
}
