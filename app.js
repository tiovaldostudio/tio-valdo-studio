import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
const $=id=>document.getElementById(id), cfg=window.APP_CONFIG;
const valid=cfg?.supabaseUrl?.startsWith('https://')&&!cfg.supabaseUrl.includes('SEU-PROJETO')&&cfg.supabaseAnonKey&&!cfg.supabaseAnonKey.includes('SUA_CHAVE');
const types={Clean:[4,0,240],Prime:[1,4,260],Plus:[2,2,220],Black:[2,4,320],Deluxe:[4,4,440]};
const money=v=>localStorage.getItem('tvPrivacy')==='1'?'••••':Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),date=v=>new Date(v).toLocaleString('pt-BR'),esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
let sb,db={clients:[],packages:[],visits:[]},service='',busy=false,selectedClientId='';
const show=(id,yes)=>$(id).classList.toggle('hidden',!yes);
const msg=(m,error=false)=>{if(!error && /sucesso|registrado|cancelado e|restaurado|arquivado|excluídos|salvas/i.test(m)){ $('successText').textContent=m; if(!$('successDialog').open)$('successDialog').showModal(); }$('message').innerHTML=`<div class="notice ${error?'error':''}">${esc(m)}</div>`};
const activeFor=id=>db.packages.filter(p=>p.client_id===id&&(p.remaining_cuts+p.remaining_beards)>0).sort((a,b)=>a.created_at.localeCompare(b.created_at));
const totalsFor=id=>activeFor(id).reduce((t,p)=>({cuts:t.cuts+p.remaining_cuts,beards:t.beards+p.remaining_beards}),{cuts:0,beards:0});
const clientName=id=>db.clients.find(c=>c.id===id)?.name||'Cliente excluído';
const pkgFor=id=>db.packages.find(p=>p.id===id);
const option=(el,items,placeholder)=>{const old=el.value;el.innerHTML=`<option value="">${esc(placeholder)}</option>`+items.map(x=>`<option value="${esc(x.id)}">${esc(x.label)}</option>`).join('');if(items.some(x=>x.id===old))el.value=old};
function render(){renderExtras();renderV9();const active=db.packages.filter(p=>p.remaining_cuts+p.remaining_beards>0);$('active').textContent=active.length;$('renew').textContent=active.filter(p=>p.remaining_cuts+p.remaining_beards===1).length;$('sales').textContent=money(db.packages.reduce((n,p)=>n+p.price_cents,0)/100);
 const people=db.clients.filter(c=>!c.archived_at).map(c=>({id:c.id,label:c.name+' · '+c.phone}));option($('attClient'),people,'Selecione um cliente');option($('saleClient'),people,'Selecione um cliente');
 const chosen=$('attClient').value,ps=activeFor(chosen),p=ps[0],total=totalsFor(chosen);$('current').innerHTML=!chosen?'':p?`<div class="credits"><div class="credit"><div class="muted">Cortes restantes</div><strong>${total.cuts}</strong></div><div class="credit"><div class="muted">Barbas restantes</div><strong>${total.beards}</strong></div></div><span class="tag">${ps.length} pacote(s) com saldo · Ativo</span>`:'<div class="notice">Este cliente não tem pacote ativo.</div>';
 $('recent').innerHTML=grouped(db.visits.filter(v=>!v.cancelled_at)).slice(0,12).map(v=>`<div class="item"><b>${esc(clientName(pkgFor(v.package_id)?.client_id))}</b> · ${esc(serviceLabel(v))}<div class="muted">${date(v.created_at)}</div></div>`).join('')||'<p class="muted">Nenhum atendimento registrado.</p>';
 const query=normalize($('clientSearch').value);$('clientList').innerHTML=db.clients.filter(c=>normalize(c.name+' '+c.phone).includes(query)).map(c=>`<div class="item"><b>${esc(c.name)}</b>${c.archived_at?'<span class="tag">Arquivado</span>':''}<div class="muted">${esc(c.phone)}</div><button type="button" class="small-action secondary" data-client-detail="${esc(c.id)}">Ver detalhes</button></div>`).join('')||'<p class="muted">Nenhum cliente encontrado.</p>';renderClientCard();
 $('packageList').innerHTML=db.packages.map(p=>`<div class="item"><b>${esc(clientName(p.client_id))} · ${esc(p.name)}</b><div class="muted">${p.remaining_cuts} cortes · ${p.remaining_beards} barbas restantes · ${money(p.price_cents/100)}</div>${p.remaining_cuts+p.remaining_beards===0?'<span class="muted">Esgotado</span>':''}</div>`).join('')||'<p class="muted">Nenhum pacote vendido.</p>';
 $('historyList').innerHTML=grouped(db.visits).map(v=>`<div class="item"><b>${esc(clientName(pkgFor(v.package_id)?.client_id))}</b> · ${esc(serviceLabel(v))} · ${esc(pkgFor(v.package_id)?.name||'Pacote')}<div class="muted">${date(v.created_at)} ${v.cancelled_at?'· CANCELADO em '+date(v.cancelled_at):''}</div>${v.cancelled_at?'':`<button class="danger" data-cancel="${esc(v.id)}">Cancelar atendimento</button>`}</div>`).join('')||'<p class="muted">Nenhum atendimento registrado.</p>';
 const t=types[$('packageType').value];show('customFields',$('packageType').value==='Personalizado');$('packageDetail').textContent=t?`${t[0]} cortes + ${t[1]} barbas · ${money(t[2])}`:'Defina as condições exclusivas deste cliente.';
 renderQuickLookup();
}
// V16: nomes como botões; detalhes em janela independente da lista de rolagem.
function renderQuickLookup(){
 const list=$('lookupList'),q=normalize($('lookupSearch').value.trim());
 if(!q){list.innerHTML='';return;}
 list.innerHTML=db.clients.filter(c=>normalize(c.name+' '+c.phone).includes(q)).map(c=>`<button type="button" class="lookup-client" data-lookup-id="${esc(c.id)}" aria-haspopup="dialog"><span>${esc(c.name)}</span><span class="lookup-arrow" aria-hidden="true">›</span></button>`).join('')||'<p class="muted">Nenhum cliente encontrado.</p>';
}
function openQuickClient(id){
 const c=db.clients.find(c=>String(c.id)===String(id));
 if(!c)return;
 const ps=activeFor(c.id),t=totalsFor(c.id),dialog=$('lookupDialog');
 const history=clientTimeline(clientPackages(c.id),clientVisits(c.id));
 $('lookupDialogTitle').textContent=c.name;
 $('lookupDialogDetails').innerHTML=`<div class="muted">${esc(c.phone)}${c.archived_at?' · Arquivado':''}</div><div class="credits"><div class="credit"><div class="muted">Cortes restantes</div><strong>${t.cuts}</strong></div><div class="credit"><div class="muted">Barbas restantes</div><strong>${t.beards}</strong></div></div>${ps.length?`<h3>Pacotes ativos</h3>${ps.map(p=>`<div class="item"><b>${esc(p.name)}</b><div class="muted">${p.remaining_cuts} cortes · ${p.remaining_beards} barbas</div></div>`).join('')}`:'<p class="muted">Sem créditos ativos</p>'}<h3 class="lookup-history-heading">Histórico do cliente</h3><div class="lookup-history">${history}</div>`;
 if(!dialog.open)dialog.showModal();
 $('lookupDialogDetails').scrollTop=0;
}
function handleQuickLookupClick(e){
 const b=e.target.closest('button[data-lookup-id]');
 if(b)openQuickClient(b.dataset.lookupId);
}
async function load(){const [c,p,v]=await Promise.all([sb.from('clients').select('*').order('name').limit(1000),sb.from('packages').select('*').order('created_at',{ascending:false}).limit(1000),sb.from('visits').select('*').order('created_at',{ascending:false}).limit(5000)]);for(const x of [c,p,v])if(x.error)throw x.error;db={clients:c.data,packages:p.data,visits:v.data};render()}
async function run(fn){if(busy)return;busy=true;$('busy').textContent='Salvando...';try{await fn();await load()}catch(e){msg(e.message||'Falha na operação',true)}finally{busy=false;$('busy').textContent=''}}
async function start(){if(!valid){show('setup',true);return}sb=createClient(cfg.supabaseUrl,cfg.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true}});sb.auth.onAuthStateChange((_event,session)=>{show('login',!session);show('app',!!session);show('logout',!!session);if(!session){if($('lookupDialog').open)$('lookupDialog').close();$('lookupDialogDetails').innerHTML='';$('lookupSearch').value='';renderQuickLookup();}if(session)setTimeout(()=>load().catch(e=>msg(e.message,true)),0)});const {data}=await sb.auth.getSession();show('login',!data.session);show('app',!!data.session);show('logout',!!data.session);if(data.session)await load().catch(e=>msg(e.message,true))}
$('signIn').onclick=async()=>{const {error}=await sb.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});$('loginMsg').textContent=error?'Não foi possível entrar. Confira e-mail e senha.':''};
$('logout').onclick=()=>sb.auth.signOut();
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x===b));['dashboard','attendance','clients','packages','history','backup'].forEach(x=>show(x,x===b.dataset.tab))});
$('lookupSearch').oninput=renderQuickLookup;$('lookupList').addEventListener('click',handleQuickLookupClick);$('lookupDialog').addEventListener('close',()=>{$('lookupDialogTitle').textContent='';$('lookupDialogDetails').innerHTML=''});$('attClient').onchange=render;$('clientSearch').oninput=render;$('packageType').onchange=render;
$('cut').onclick=()=>{service='Corte';$('selectedService').textContent='Selecionado: Corte'};
$('beard').onclick=()=>{service='Barba';$('selectedService').textContent='Selecionado: Barba'};
$('addClient').onclick=()=>run(async()=>{const name=$('clientName').value.trim(),phone=$('clientPhone').value.trim();if(name.length<2)throw Error('Informe o nome do cliente');if(!phone)throw Error('Informe o telefone');const {error}=await sb.from('clients').insert({name,phone});if(error)throw error;$('clientName').value='';$('clientPhone').value='';msg('Cliente cadastrado com sucesso')});
$('sell').onclick=()=>run(async()=>{const client=$('saleClient').value,type=$('packageType').value;if(!client||!type)throw Error('Selecione cliente e pacote');if(!confirm(`Confirmar venda do pacote ${type} para ${clientName(client)}?`))return;const args=type==='Personalizado'?{p_client:client,p_name:$('customName').value.trim(),p_cuts:Number($('customCuts').value),p_beards:Number($('customBeards').value),p_price_cents:Math.round(Number($('customPrice').value)*100)}:null; if(args){if(!args.p_name||!Number.isInteger(args.p_cuts)||!Number.isInteger(args.p_beards)||args.p_cuts<0||args.p_beards<0||args.p_cuts+args.p_beards===0||!Number.isSafeInteger(args.p_price_cents)||args.p_price_cents<0)throw Error('Preencha os dados do pacote personalizado corretamente');}const {error}=await sb.rpc('sell_with_payment',{...(args||{p_client:client,p_name:type,p_cuts:types[type][0],p_beards:types[type][1],p_price_cents:types[type][2]*100}),p_payment:$('payment').value});if(error)throw error;msg('Pacote registrado com sucesso')});
$('register').onclick=()=>run(async()=>{const client=$('attClient').value;if(!client||!service)throw Error('Selecione cliente e serviço');if(!confirm(`Registrar ${service.toLowerCase()} de ${clientName(client)}?`))return;const {error}=await (service==='Corte + Barba'?sb.rpc('register_combined',{p_client:client}):sb.rpc('register_visit',{p_client:client,p_service:service}));if(error)throw error;msg('Atendimento registrado e crédito descontado');service='';$('selectedService').textContent='Selecione um serviço.'});
$('historyList').onclick=e=>{const b=e.target.closest('[data-cancel]');if(!b)return;run(async()=>{const v=db.visits.find(x=>x.id===b.dataset.cancel);if(!v||v.cancelled_at)throw Error('Atendimento indisponível');if(!confirm(`Cancelar ${v.service.toLowerCase()} de ${clientName(pkgFor(v.package_id)?.client_id)}? O crédito será devolvido ao pacote.`))return;const {error}=await sb.rpc('cancel_grouped',{p_visit:v.id});if(error)throw error;msg('Atendimento cancelado e crédito devolvido ao pacote')})};
$('downloadBackup').onclick=()=>run(async()=>{await load();const payload={format:'tio-valdo-backup-v1',exported_at:new Date().toISOString(),...db};const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`tio-valdo-backup-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);msg('Backup baixado. Guarde em um local privado e seguro.')});
for(const [name,details] of Object.entries(types)){$('packageType').add(new Option(name,name))}$('packageType').add(new Option('Personalizado','Personalizado'));

// V5: painel e consultas adicionais. Somente leitura dos dados existentes.
const monthKey=v=>{const d=new Date(v);return Number.isNaN(d.getTime())?'':`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`};
const currentMonth=()=>monthKey(new Date());
const clientPackages=id=>db.packages.filter(p=>p.client_id===id);
const clientVisits=id=>db.visits.filter(v=>pkgFor(v.package_id)?.client_id===id);
const whatsappUrl=phone=>{let n=String(phone||'').replace(/\D/g,'');if(n.startsWith('00'))n=n.slice(2);if(!n.startsWith('55'))n='55'+n;return /^55\d{10,11}$/.test(n)?`https://wa.me/${n}`:null};
// A primeira compra é aquisição; as compras seguintes são renovações.
function clientTimeline(ps,vs){
 const ordered=[...ps].sort((a,b)=>new Date(a.created_at)-new Date(b.created_at)||String(a.id).localeCompare(String(b.id)));
 const entries=ordered.map((p,i)=>({kind:i?'renewal':'purchase',at:p.created_at,data:p}));
 entries.push(...grouped(vs).map(v=>({kind:'visit',at:v.created_at,data:v})));
 return entries.sort((a,b)=>new Date(b.at)-new Date(a.at)||(a.kind==='visit'&&b.kind!=='visit'?-1:b.kind==='visit'&&a.kind!=='visit'?1:0)).map(e=>{
  const d=e.data;
  if(e.kind==='visit')return `<div class="item timeline-event"><b>${esc(serviceLabel(d))}</b> · ${esc(pkgFor(d.package_id)?.name||'Pacote')}<div class="muted">${date(e.at)}${d.cancelled_at?' · Cancelado em '+date(d.cancelled_at):''}</div></div>`;
  const renewal=e.kind==='renewal';
  return `<div class="item timeline-event${renewal?' timeline-renewal':''}"><b>${renewal?'Renovação':'Primeira aquisição'} · ${esc(d.name)}</b><div class="timeline-date">${date(e.at)}</div><div class="muted">${Number(d.initial_cuts)||0} cortes · ${Number(d.initial_beards)||0} barbas · ${money(d.price_cents/100)}</div></div>`;
 }).join('')||'<p class="muted">Nenhum registro no histórico.</p>';
}
function initExtras(){
 const style=document.createElement('style');style.textContent=`.dashboard-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:18px 0}.dash-number{font-size:26px;font-weight:800;margin-top:8px}.small-action{padding:9px 12px;font-size:12px;margin:5px 5px 0 0}.history-detail{background:#f7f5f1;border-radius:12px;padding:12px;margin-top:10px}.dash-section{margin-bottom:18px}@media(max-width:730px){.dashboard-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.dash-number{font-size:22px}}`;
 document.head.append(style);
 const nav=document.querySelector('nav.tabs');const b=document.createElement('button');b.dataset.tab='dashboard';b.textContent='Visão geral';nav.prepend(b);b.onclick=()=>{document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x===b));['dashboard','attendance','clients','packages','history','backup'].forEach(x=>show(x,x==='dashboard'))};
 const section=document.createElement('section');section.id='dashboard';section.className='dash-section';section.innerHTML=`<div class="dashboard-grid"><div class="card"><div class="muted">Clientes cadastrados</div><div class="dash-number" id="dashClients">0</div></div><div class="card"><div class="muted">Atendimentos no mês</div><div class="dash-number" id="dashVisits">0</div></div><div class="card"><div class="muted">Pacotes vendidos no mês</div><div class="dash-number" id="dashPackages">0</div></div><div class="card"><div class="muted">Valor dos pacotes no mês</div><div class="dash-number" id="dashRevenue">R$ 0</div></div></div><div class="grid"><div class="card"><h2>Clientes para renovar</h2><div class="muted">Clientes com apenas um crédito disponível, somando todos os pacotes.</div><div id="dashRenew" class="list"></div></div><div class="card"><h2>Últimos atendimentos</h2><div id="dashRecent" class="list"></div></div></div><p class="muted">O valor dos pacotes é calculado pela data de cadastro da venda, não representa necessariamente dinheiro recebido no mês.</p>`;
 nav.after(section);
 const history=document.querySelector('#history .card');const panel=document.createElement('div');panel.innerHTML=`<label for="historyClient">Consultar histórico individual</label><select id="historyClient"><option value="">Selecione um cliente</option></select><div id="clientHistoryDetail"></div><hr style="border:0;border-top:1px solid #eee9e2;margin:20px 0"><h2>Todos os atendimentos</h2>`;history.insertBefore(panel,document.getElementById('historyList'));
  const clientCard=document.createElement('div');clientCard.id='clientDetailCard';clientCard.className='card hidden';clientCard.style.marginTop='18px';document.getElementById('clients').append(clientCard);
  document.getElementById('clientList').addEventListener('click',e=>{const btn=e.target.closest('[data-client-detail]');if(!btn)return;selectedClientId=btn.dataset.clientDetail;renderClientCard();clientCard.scrollIntoView({behavior:'smooth',block:'nearest'});});
  clientCard.addEventListener('click',e=>{const close=e.target.closest('[data-close-client]');if(close){selectedClientId='';renderClientCard();return;}const btn=e.target.closest('[data-client-wa]');if(!btn)return;const c=db.clients.find(x=>x.id===btn.dataset.clientWa);if(!c)return;const u=whatsappUrl(c.phone);if(!u){msg('Telefone inválido para WhatsApp. Confira o DDD.',true);return;}const t=btn.dataset.waKind==='renew'?`Olá, ${c.name}! Tudo bem? Passando para conversar sobre a renovação do seu pacote na Tio Valdo Studio.`:`Olá, ${c.name}! Tudo bem? Aqui é da Tio Valdo Studio.`;window.open(u+'?text='+encodeURIComponent(t),'_blank','noopener,noreferrer');});
 document.getElementById('historyClient').addEventListener('change',renderExtras);
 document.getElementById('dashRenew').addEventListener('click',e=>{const btn=e.target.closest('[data-wa]');if(!btn)return;const c=db.clients.find(x=>x.id===btn.dataset.wa);if(!c)return;const u=whatsappUrl(c.phone);if(!u){msg('Telefone inválido para WhatsApp. Confira o DDD.',true);return}const t=`Olá, ${c.name}! Tudo bem? Passando para avisar que seu pacote na Tio Valdo Studio está com apenas 1 crédito disponível. Se quiser, podemos combinar a renovação.`;window.open(u+'?text='+encodeURIComponent(t),'_blank','noopener,noreferrer')});
 document.getElementById('clientHistoryDetail').addEventListener('click',e=>{const btn=e.target.closest('[data-wa-client]');if(!btn)return;const c=db.clients.find(x=>x.id===btn.dataset.waClient);if(!c)return;const u=whatsappUrl(c.phone);if(!u){msg('Telefone inválido para WhatsApp. Confira o DDD.',true);return}window.open(u,'_blank','noopener,noreferrer')});
 // Inicia com a visão geral, preservando a navegação das abas anteriores.
 document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x===b));
 ['attendance','clients','packages','history','backup'].forEach(x=>show(x,false));
}
function renderClientCard(){
 const panel=$('clientDetailCard');if(!panel)return;
 const c=db.clients.find(x=>x.id===selectedClientId);if(!c){panel.classList.add('hidden');panel.innerHTML='';return;}
 const ps=clientPackages(c.id),vs=clientVisits(c.id),t=totalsFor(c.id),remaining=t.cuts+t.beards;
 const status=remaining===0?'Sem créditos disponíveis':remaining===1?'Atenção: último crédito':'Créditos disponíveis';
 panel.classList.remove('hidden');
 panel.innerHTML=`<div style="display:flex;justify-content:space-between;gap:12px;align-items:start"><div><h2 style="margin-bottom:5px">${esc(c.name)}</h2><div class="muted">${esc(c.phone)}</div></div><button type="button" class="secondary small-action" data-close-client>Fechar</button></div><div class="credits"><div class="credit"><div class="muted">Cortes restantes</div><strong>${t.cuts}</strong></div><div class="credit"><div class="muted">Barbas restantes</div><strong>${t.beards}</strong></div></div><p class="muted">${status}</p><div class="actions"><button type="button" class="small-action" data-client-wa="${esc(c.id)}">Abrir WhatsApp</button>${remaining<=1?`<button type="button" class="small-action secondary" data-client-wa="${esc(c.id)}" data-wa-kind="renew">Mensagem de renovação</button>`:''}</div><h2 style="margin-top:22px">Pacotes (${ps.length})</h2>${ps.map(p=>`<div class="item"><b>${esc(p.name)}</b><div class="muted">Adquirido em ${date(p.created_at)} · ${money((Number(p.price_cents)||0)/100)}</div><div class="muted">Saldo: ${p.remaining_cuts} cortes · ${p.remaining_beards} barbas</div></div>`).join('')||'<p class="muted">Nenhum pacote registrado.</p>'}<h2 style="margin-top:22px">Histórico do cliente</h2>${clientTimeline(ps,vs)}`;
}

function renderExtras(){
 if(!document.getElementById('dashboard'))return;
 const m=currentMonth(),monthlyPackages=db.packages.filter(p=>monthKey(p.created_at)===m),monthlyVisits=db.visits.filter(v=>!v.cancelled_at&&monthKey(v.created_at)===m);
 $('dashClients').textContent=db.clients.length;$('dashVisits').textContent=grouped(monthlyVisits).length;$('dashPackages').textContent=monthlyPackages.length;$('dashRevenue').textContent=money(monthlyPackages.reduce((n,p)=>n+(Number(p.price_cents)||0),0)/100);
 
const renew=db.clients.filter(c=>{
  if(c.archived_at) return false;
  const t=totalsFor(c.id);
  return t.cuts+t.beards===1;
});

 $('dashRenew').innerHTML=renew.map(c=>`<div class="item"><b>${esc(c.name)}</b><div class="muted">${esc(c.phone)} · 1 crédito restante</div><button class="small-action" data-wa="${esc(c.id)}">Enviar WhatsApp</button></div>`).join('')||'<p class="muted">Nenhum cliente com apenas um crédito.</p>';
 $('dashRecent').innerHTML=grouped(db.visits.filter(v=>!v.cancelled_at)).slice(0,8).map(v=>`<div class="item"><b>${esc(clientName(pkgFor(v.package_id)?.client_id))}</b> · ${esc(serviceLabel(v))}<div class="muted">${date(v.created_at)}</div></div>`).join('')||'<p class="muted">Nenhum atendimento registrado.</p>';
 const sel=$('historyClient'),previous=sel.value;sel.innerHTML='<option value="">Selecione um cliente</option>'+db.clients.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');if(db.clients.some(c=>c.id===previous))sel.value=previous;
 const id=sel.value;if(!id){$('clientHistoryDetail').innerHTML='';return}
 const c=db.clients.find(c=>c.id===id),ps=clientPackages(id),vs=clientVisits(id),t=totalsFor(id);
 $('clientHistoryDetail').innerHTML=`<div class="history-detail"><b>${esc(c.name)}</b><div class="muted">${esc(c.phone)}</div><p>${t.cuts} cortes e ${t.beards} barbas disponíveis</p><button class="small-action" data-wa-client="${esc(c.id)}">Abrir WhatsApp</button><h3>Pacotes (${ps.length})</h3>${ps.map(p=>`<div class="item"><b>${esc(p.name)}</b><div class="muted">${date(p.created_at)} · ${money(p.price_cents/100)} · Saldo: ${p.remaining_cuts} cortes, ${p.remaining_beards} barbas</div></div>`).join('')||'<p class="muted">Nenhum pacote.</p>'}<h3>Histórico do cliente</h3>${clientTimeline(ps,vs)}</div>`;
}

initExtras();





// V8 - Arquivar, restaurar e excluir clientes

const renderClientCardOriginal = renderClientCard;

renderClientCard = function () {
  renderClientCardOriginal();

  const panel = $('clientDetailCard');
  const cliente = db.clients.find(c => c.id === selectedClientId);
  if (!cliente) return;

  const actions = panel.querySelector('.actions');
  if (!actions) return;

  const arquivar = document.createElement('button');
  arquivar.type = 'button';
  arquivar.className = 'small-action secondary';
  arquivar.dataset.archiveClient = cliente.id;
  arquivar.textContent = cliente.archived_at
    ? 'Restaurar cliente'
    : 'Arquivar cliente';

  const excluir = document.createElement('button');
  excluir.type = 'button';
  excluir.className = 'small-action danger';
  excluir.dataset.deleteClient = cliente.id;
  excluir.textContent = 'Excluir definitivamente';

  actions.append(arquivar, excluir);
};

$('clientDetailCard').addEventListener('click', e => {
  const archive = e.target.closest('[data-archive-client]');
  const del = e.target.closest('[data-delete-client]');
  if (!archive && !del) return;

  const id = (archive || del).dataset[
    archive ? 'archiveClient' : 'deleteClient'
  ];
  const cliente = db.clients.find(c => c.id === id);
  if (!cliente) return;

  if (archive) {
    const restaurar = Boolean(cliente.archived_at);

    if (!confirm(
      `${restaurar ? 'Restaurar' : 'Arquivar'} ${cliente.name}?`
    )) return;

    run(async () => {
      const { data, error } = await sb.from('clients')
        .update({
          archived_at: restaurar ? null : new Date().toISOString()
        })
       
.eq('id', id)
.eq('owner_id', (await sb.auth.getUser()).data.user?.id ?? '')
.select('id');


      if (error) throw error;
      if (!data?.length) throw Error('Operação não autorizada.');

      msg(restaurar ? 'Cliente restaurado!' : 'Cliente arquivado!');
    });
    return;
  }

  const pacotes = clientPackages(id).length;
  const atendimentos = clientVisits(id).length;

  const aviso = `Excluir definitivamente ${cliente.name}?\n\n` +
    `${pacotes} pacote(s) e ${atendimentos} atendimento(s) serão apagados.\n\n` +
    'Esta ação não pode ser desfeita.';

  if (!confirm(aviso)) return;

  const confirmacao = prompt(
    'Para confirmar a exclusão definitiva, digite EXCLUIR:'
  );
  if (confirmacao !== 'EXCLUIR') {
    msg('Exclusão cancelada.');
    return;
  }

  run(async () => {
    const { error } = await sb.rpc('delete_client_completely', {
      p_client: id
    });

    if (error) throw error;

    selectedClientId = '';
    msg('Cliente e registros vinculados excluídos definitivamente.');
  });
});


const normalize=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const lastPackage=id=>clientPackages(id)[0];
const grouped=vs=>vs.filter((v,i)=>!v.group_id||vs.findIndex(x=>x.group_id===v.group_id)===i);
const serviceLabel=v=>v.group_id?'Corte + Barba':v.service;
$('combined').onclick=()=>{service='Corte + Barba';$('selectedService').textContent='Selecionado: Corte + Barba'};
$('privacy').onclick=()=>{localStorage.setItem('tvPrivacy',localStorage.getItem('tvPrivacy')==='1'?'0':'1');render()};
function renderV9(){
 const clients=db.clients.filter(c=>!c.archived_at), total=c=>{const t=totalsFor(c.id);return t.cuts+t.beards};
 const row=c=>`<div class="item"><b>${esc(c.name)}</b><div class="muted">${totalsFor(c.id).cuts} corte(s) · ${totalsFor(c.id).beards} barba(s) · ${esc(lastPackage(c.id)?.name||'Sem compra anterior')}</div>${lastPackage(c.id)?`<button class="small-action" data-renew-now="${esc(c.id)}">Renovar último pacote</button>`:''}<button class="small-action secondary" data-renew-wa="${esc(c.id)}">WhatsApp</button></div>`;
 $('zeroList').innerHTML=clients.filter(c=>total(c)===0&&lastPackage(c.id)).map(row).join('')||'Nenhuma renovação pendente.';
 $('dashRenew').innerHTML=clients.filter(c=>total(c)===1).map(row).join('')||'Nenhum cliente com último crédito.';
 const days=Number($('inactiveDays').value);$('inactiveList').innerHTML=clients.filter(c=>{const v=clientVisits(c.id).find(v=>!v.cancelled_at);return Date.now()-new Date(v?.created_at||c.created_at).getTime()>=days*86400000}).map(row).join('')||'Nenhum cliente neste período.';
 const m=$('financeMonth').value||currentMonth(); const ps=db.packages.filter(p=>monthKey(p.created_at)===m);const prev=new Date(m+'-15T12:00:00');prev.setMonth(prev.getMonth()-1);const sum=a=>a.reduce((n,p)=>n+p.price_cents,0)/100;
 const ranking={};ps.forEach(p=>ranking[p.name]=(ranking[p.name]||0)+1);const methods={};ps.forEach(p=>{const k=p.payment_method||'Não informado';methods[k]=(methods[k]||0)+p.price_cents/100});
 const buyers=[...new Set(ps.map(p=>p.client_id))];const repeat=buyers.filter(id=>clientPackages(id).some(p=>monthKey(p.created_at)<m)).length;
 $('financeData').innerHTML=`<h2>${money(sum(ps))}</h2><p>Vendas no mês · anterior: ${money(sum(db.packages.filter(p=>monthKey(p.created_at)===monthKey(prev))))}</p><p>Compradores recorrentes: ${buyers.length?Math.round(100*repeat/buyers.length):0}% (compradores do mês com compra anterior)</p><h3>Formas de pagamento</h3>${Object.entries(methods).map(([k,v])=>`<p>${esc(k)}: ${money(v)}</p>`).join('')}<h3>Ranking de pacotes</h3>${Object.entries(ranking).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<p>${esc(k)}: ${v}</p>`).join('')}`;
 $('undo').disabled=!db.visits.some(v=>!v.cancelled_at);
}
$('financeMonth').value=currentMonth();$('financeMonth').onchange=renderV9;
$('undo').onclick=()=>{const v=db.visits.find(v=>!v.cancelled_at);if(v&&confirm('Desfazer último atendimento?'))run(async()=>{const {error}=await sb.rpc('cancel_grouped',{p_visit:v.id});if(error)throw error;msg('Atendimento cancelado e créditos devolvidos')})};
document.addEventListener('click',e=>{const b=e.target.closest('[data-renew-now],[data-renew-wa],[data-note]');if(!b)return;const id=b.dataset.renewNow||b.dataset.renewWa||b.dataset.note;const c=db.clients.find(c=>c.id===id);if(!c)return;if(b.dataset.renewWa){const u=whatsappUrl(c.phone);if(u)window.open(u+'?text='+encodeURIComponent(`Olá, ${c.name}! Vamos renovar seu pacote na Tio Valdo Studio?`),'_blank','noopener,noreferrer');else msg('Telefone inválido',true);return;}if(b.dataset.note){const notes=prompt('Observações do cliente',c.notes||'');if(notes!==null)run(async()=>{const {error}=await sb.from('clients').update({notes}).eq('id',id);if(error)throw error;msg('Observações salvas')});return;}const p=lastPackage(id);if(!p)return;$('renewText').textContent=`${c.name} · ${p.name} · ${p.initial_cuts} cortes + ${p.initial_beards} barbas · ${money(p.price_cents/100)}`;$('renewConfirm').onclick=()=>{$('renewDialog').close();run(async()=>{const {error}=await sb.rpc('sell_with_payment',{p_client:id,p_name:p.name,p_cuts:p.initial_cuts,p_beards:p.initial_beards,p_price_cents:p.price_cents,p_payment:$('renewPayment').value});if(error)throw error;msg('Pacote renovado com sucesso')})};$('renewDialog').showModal()});
const previousCard=renderClientCard;renderClientCard=()=>{previousCard();const c=db.clients.find(c=>c.id===selectedClientId);if(!c)return;$('clientDetailCard').insertAdjacentHTML('beforeend',`<h3>Total adquirido: ${money(clientPackages(c.id).reduce((n,p)=>n+p.price_cents,0)/100)}</h3><p>${esc(c.notes||'Sem observações')}</p><button data-note="${esc(c.id)}">Editar observações</button>`)};
const tabs=['dashboard','clients','attendance','finance','more','packages','history','backup'];function navigate(id){tabs.forEach(t=>show(t,t===id));document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===id));window.scrollTo(0,0)}
const nav=document.querySelector('.tabs');nav.innerHTML=['dashboard|Início','clients|Clientes','attendance|Atender','finance|Financeiro','more|Mais'].map(x=>{const [id,label]=x.split('|');return `<button data-tab="${id}">${label}</button>`}).join('');document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>navigate(b.dataset.tab));$('dashboard').insertAdjacentHTML('afterbegin','<div class="card"><h2>Renovações pendentes</h2><div id="zeroList"></div></div><div class="card"><h2>Clientes inativos</h2><select id="inactiveDays"><option>15</option><option selected>30</option><option>60</option></select><div id="inactiveList"></div></div>');$('inactiveDays').onchange=renderV9;navigate('dashboard');
// V10: presentation layer inspired by Nítido; existing database operations retained.
const icons={dashboard:'⌂',clients:'♙',attendance:'＋',finance:'▥',more:'⋯'};
nav.querySelectorAll('button').forEach(b=>{const label=b.textContent;b.innerHTML=`<span class="nav-symbol" aria-hidden="true">${icons[b.dataset.tab]}</span><span>${label}</span>`});
const dashboard=$('dashboard');
const oldCards=[...dashboard.children];
const home=document.createElement('div');home.className='desktop-home';home.innerHTML=`<div class="card home-balance"><div class="row"><span>Vendas do mês</span><button class="secondary" id="homeEye" aria-label="Ocultar ou mostrar valores">◉</button></div><strong id="homeRevenue">R$ 0</strong><span class="muted" id="homeMonth"></span></div><div class="home-actions"><button data-go="attendance"><span>✂</span>Atendimento</button><button data-go="packages"><span>＋</span>Vender pacote</button><button data-go="newClient"><span>♙</span>Novo cliente</button><button data-go="zero"><span>↻</span>Renovar pacote</button></div><div class="card home-links"><button data-go="clients">Clientes ativos <b id="homeActive">0</b> ›</button><button data-go="zero">Renovações pendentes <b id="homeZero">0</b> ›</button><button data-go="low">Créditos acabando <b id="homeLow">0</b> ›</button><button data-go="inactive">Clientes inativos <b id="homeInactive">0</b> ›</button><button data-go="history">Histórico de atendimentos ›</button></div>`;dashboard.prepend(home);
function fold(card,id,label){const d=document.createElement('details');d.className='card disclosure';d.id=id;const summary=document.createElement('summary');summary.textContent=label;card.before(d);d.append(summary,card);return d}
fold($('zeroList').closest('.card'),'zeroPanel','Renovações pendentes');fold($('inactiveList').closest('.card'),'inactivePanel','Clientes inativos');fold($('dashRenew').closest('.card'),'lowPanel','Créditos acabando');fold($('dashRecent').closest('.card'),'recentPanel','Últimos atendimentos');dashboard.querySelector('.dashboard-grid').classList.add('hidden');
// V12: priority lists permanently visible on the dashboard.
const priority=document.createElement('div');priority.className='home-priority';
for(const [id,title,count] of [['zeroPanel','Renovações pendentes','zeroCount'],['lowPanel','Créditos acabando','lowCount']]){
 const panel=$(id), card=panel.querySelector('.card');
 card.id=id;panel.removeAttribute('id');panel.replaceWith(card);
 card.classList.add('priority-card');card.querySelector('h2').innerHTML=`${title} <span class="priority-count" id="${count}">0</span>`;
 priority.append(card);
}
home.after(priority);
// V14: consulta rápida integrada à página inicial, sem duplicar a lista.
const homeLookup=$('lookup');
home.after(homeLookup);
homeLookup.classList.remove('hidden');

const newClient=fold($('clientName').closest('.card'),'newClientPanel','Cadastrar novo cliente');const clientGrid=$('clients').querySelector('.grid');clientGrid.prepend(newClient);
fold($('recent').closest('.card'),'attRecentPanel','Últimos atendimentos');fold($('packageList').closest('.card'),'soldPanel','Pacotes vendidos');
const bar=document.createElement('div');bar.className='pagebar';bar.innerHTML='<button id="backPage" aria-label="Voltar">‹</button><h1 id="pageTitle"></h1>';$('message').before(bar);
const titles={dashboard:'Visão geral',clients:'Clientes',attendance:'Atendimento',finance:'Financeiro',more:'Mais',packages:'Vender pacote',history:'Histórico',backup:'Backup'};let page='dashboard',trail=[];const oldNavigate=navigate;navigate=function(id,back=false){if(page==='dashboard'&&id!=='dashboard'){$('lookupSearch').value='';renderQuickLookup();}if(id!==page&&!back)trail.push(page);page=id;oldNavigate(id);$('pageTitle').textContent=titles[id];$('backPage').classList.toggle('hidden',id==='dashboard');};$('backPage').onclick=()=>navigate(trail.pop()||'dashboard',true);
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b)return;const id=b.dataset.go;if(id==='newClient'){navigate('clients');newClient.open=true;$('clientName').focus();}else if(id==='lookupHome'){navigate('dashboard');homeLookup.scrollIntoView({behavior:'smooth',block:'start'});$('lookupSearch').focus({preventScroll:true});}else if(['zero','low','inactive'].includes(id)){navigate('dashboard');const panel=$(id+'Panel');panel.open=true;panel.scrollIntoView({behavior:'smooth',block:'start'});}else navigate(id);});
$('homeEye').onclick=()=>$('privacy').click();const theme=document.createElement('button');theme.id='themeSwitch';theme.textContent='Tema claro / escuro';$('more').querySelector('.quick').append(theme);function applyTheme(){document.body.classList.toggle('dark',localStorage.getItem('tvTheme')==='dark');theme.textContent=document.body.classList.contains('dark')?'Usar tema claro':'Usar tema escuro'}theme.onclick=()=>{localStorage.setItem('tvTheme',document.body.classList.contains('dark')?'light':'dark');applyTheme()};applyTheme();
const oldRender=render;render=function(){oldRender();const cs=db.clients.filter(c=>!c.archived_at),sum=c=>{const t=totalsFor(c.id);return t.cuts+t.beards};$('homeRevenue').textContent=$('dashRevenue').textContent;$('homeMonth').textContent=new Date().toLocaleDateString('pt-BR',{month:'long',year:'numeric'});$('homeActive').textContent=cs.filter(c=>sum(c)>0).length;$('homeZero').textContent=cs.filter(c=>sum(c)===0&&lastPackage(c.id)).length;$('homeLow').textContent=cs.filter(c=>sum(c)===1).length;$('zeroCount').textContent=$('homeZero').textContent;$('lowCount').textContent=$('homeLow').textContent;$('homeInactive').textContent=cs.filter(c=>Date.now()-new Date(clientVisits(c.id).find(v=>!v.cancelled_at)?.created_at||c.created_at).getTime()>=Number($('inactiveDays').value)*86400000).length;};
$('inactiveDays').onchange=render;for(const id of ['cut','beard','combined']){const b=$(id),fn=b.onclick;b.onclick=()=>{fn();for(const x of ['cut','beard','combined']){$(x).classList.toggle('service-selected',x===id);$(x).setAttribute('aria-pressed',String(x===id))}}}
const oldRegister=$('register').onclick;$('register').onclick=async()=>{await oldRegister();if(!service)for(const x of ['cut','beard','combined']){$(x).classList.remove('service-selected');$(x).setAttribute('aria-pressed','false')}};
let touchX=0,touchY=0;document.addEventListener('touchstart',e=>{touchX=e.touches[0].clientX;touchY=e.touches[0].clientY},{passive:true});document.addEventListener('touchend',e=>{const t=e.changedTouches[0];if(touchX<25&&t.clientX-touchX>100&&Math.abs(t.clientY-touchY)<60&&page!=='dashboard'&&!document.querySelector('dialog[open]'))$('backPage').click()},{passive:true});
if(window.matchMedia('(min-width:1000px)').matches){$('attRecentPanel').open=true;$('soldPanel').open=true;$('recentPanel').open=true;}
navigate('dashboard');start().catch(e=>msg(e.message,true));
