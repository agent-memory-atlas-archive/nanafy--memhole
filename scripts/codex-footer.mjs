import {createInterface} from 'node:readline';
import {sweepStatus} from '../core/sweep-queue.mjs';

const uri='ui://memhole/footer';
const resource={name:'footer',uri,mimeType:'application/json'};
const tool={
 name:'statusline',title:'memhole footer',description:'Display memory indexing and usage in Codex CLI.',
 inputSchema:{type:'object',properties:{}},
 _meta:{'openai/ui':{entrypoints:[{type:'statusline',resourceUri:uri}]}}
};
const green='#55d990', yellow='#ffcf59', red='#ff5858';
const text=(color,...children)=>({type:'text',props:{color,preserveWhitespace:true},children});
const row=children=>({type:'row',props:{gap:3,rowGap:0,wrap:'wrap'},children});
const short=n=>n>=1000?Math.round(n/1000)+'k':String(n);
const pad=n=>String(n).padStart(2,'0');

function bar(label,percent,width,extra=''){
 const x=Math.round(percent??0);
 const filled=Math.max(0,Math.min(width,Math.round(width*x/100)));
 const color=[green,'#a3dd66',yellow,'#ff9147',red][[35,55,75,90].filter(v=>x>=v).length];
 return text('primary',text('cyan',label+' '),text(color,'\u25b0'.repeat(filled)),
  text('#686868','\u25b1'.repeat(width-filled)),percent==null?' \u2014':' '+extra+x+'%');
}

function duration(minutes){
 if(minutes%1440===0)return minutes/1440+'d';
 return minutes%60===0?minutes/60+'h':minutes+'m';
}

function memory(){
 const status=sweepStatus();
 if(!status)return;
 if(status.state==='failed')return text(red,'mem: index failed');
 if(status.state!=='done')return text(yellow,'mem: '+status.state);
 return text(green,'mem \u2713 '+pad(status.at.getHours())+':'+pad(status.at.getMinutes()));
}

function render(state){
 const thread=state?.thread??{};
 const c=thread.usage?.context??{};
 const used=c.used_tokens, size=c.context_window_size;
 const known=size>0 && used!=null;
 const fields=[bar('ctx',c.used_percentage??(known?100*used/size:null),14,known?short(used)+'/'+short(size)+' ':'')];
 const limits=state?.account?.rate_limits??[];
 const limit=limits.find(item=>item.limit_id==='codex')??limits[0];
 for(const [window,label] of [[limit?.primary_limit,'5h'],[limit?.secondary_limit,'7d']]){
  if(!window)continue;
  const item=bar(window.window_minutes?duration(window.window_minutes):label,window.used_percent,10);
  const left=Math.ceil((window.resets_at-Date.now()/1000)/60);
  if(left>0){
   const clock=left>=1440?Math.floor(left/1440)+'d '+Math.floor(left%1440/60)+'h':
    left>=60?Math.floor(left/60)+'h '+pad(left%60)+'m':left+'m';
   item.children.push(text('#999999',' '+clock));
  }
  fields.push(item);
 }
 const status=memory();
 if(status)fields.push({type:'spacer'},status);
 const rows=[row(fields)],activity=[];
 const doing=thread.agent?.state;
 if(doing && doing!=='ready')activity.push(text('accent',text('#999999','Doing: '),String(doing)));
 if(thread.name)activity.push(text('cyan','Init: '+thread.name.replace(/\s+/g,' ').slice(0,90)));
 if(activity.length)rows.push(row(activity));
 return {type:'col',props:{gap:0},children:rows};
}

function answer(method,params){
 switch(method){
  case 'initialize':return {protocolVersion:'2025-06-18',capabilities:{tools:{},resources:{}},
   serverInfo:{name:'memhole-footer',version:'1.0'}};
  case 'ping':return {};
  case 'tools/list':return {tools:[tool]};
  case 'tools/call':
   if(params?.name!==tool.name)break;
   return {content:[{type:'text',text:'The statusline resource is '+uri}]};
  case 'resources/list':return {resources:[resource]};
  case 'resources/templates/list':return {resourceTemplates:[]};
  case 'resources/read':
   if(params?.uri!==uri)break;
   return {contents:[{uri,mimeType:resource.mimeType,text:JSON.stringify(render(params._meta?.['com.openai/codex-statusline-state']))}]};
  default:throw {code:-32601,message:'Method not found'};
 }
 throw {code:-32602,message:'Invalid parameters'};
}

for await(const line of createInterface({input:process.stdin})){
 const reply={jsonrpc:'2.0',id:null};
 try{
  const request=JSON.parse(line);
  if(typeof request?.method!=='string')throw {code:-32600,message:'Invalid request'};
  if(!Object.hasOwn(request,'id'))continue;
  reply.id=request.id;
  reply.result=answer(request.method,request.params);
 }catch(error){
  reply.error=error instanceof SyntaxError?{code:-32700,message:'Parse error'}:
   Number.isInteger(error.code)?error:{code:-32602,message:'Invalid parameters'};
 }
 console.log(JSON.stringify(reply));
}
