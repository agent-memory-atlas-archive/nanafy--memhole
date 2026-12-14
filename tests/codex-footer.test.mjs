import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {sweepPaths} from '../core/sweep-queue.mjs';

const dir=mkdtempSync(join(tmpdir(),'footer-'));
const db=join(dir,'memory.db'), paths=sweepPaths(db);
const state={thread:{name:'Example',usage:{context:{used_tokens:3,context_window_size:4}}},
 account:{rate_limits:[{limit_id:'codex',primary_limit:{used_percent:10},secondary_limit:{used_percent:40}}]}};
function check(root,expected){
 const manifest=JSON.parse(readFileSync(join(root,'.codex-plugin/plugin.json')));
 const provider=manifest.mcpServers['memhole-footer'];
 assert.equal(provider.command,'node');
 const uri='ui://memhole/footer';
 const input=['initialize','tools/list','resources/read'].map((method,id)=>JSON.stringify({
  jsonrpc:'2.0',id,method,params:{uri,_meta:{'com.openai/codex-statusline-state':state}}
 })).join('\n')+'\n';
 const run=spawnSync(process.execPath,provider.args,{cwd:resolve(root,provider.cwd),input,encoding:'utf8',
  env:{...process.env,MEMHOLE_DB:db},timeout:10000});
 assert.equal(run.status,0,run.stderr);
 const [,tools,read]=run.stdout.trim().split('\n').map(s=>JSON.parse(s).result);
 const tool=tools.tools[0];
 assert.equal(tool.name,'statusline');
 assert.deepEqual(tool._meta['openai/ui'].entrypoints,[{type:'statusline',resourceUri:uri}]);
 const [top,activity]=JSON.parse(read.contents[0].text).children;
 assert.match(JSON.stringify(activity),/Example/);
 assert.match(JSON.stringify(top.children[0]),/75%/);
 assert.equal(top.children.length,expected?5:3);
 const flat=node=>typeof node==='string'?node:node.children.map(flat).join('');
 if(expected){
  assert.equal(top.children.at(-2).type,'spacer');
  assert.ok(flat(top.children.at(-1)).startsWith(expected));
 }
 return top.children.slice(0,3).map(flat).join('   ');
}

function terminal(agent,width=120){
 const data={context_window:{total_input_tokens:3,context_window_size:4},terminal_width:width,
  quota:{gemini_5h:{remaining_fraction:0.9},gemini_weekly:{remaining_fraction:0.6}},
  rate_limits:{five_hour:{used_percentage:10},seven_day:{used_percentage:40}}};
 const run=spawnSync(process.execPath,['--input-type=module','-e',
  "import {terminalFooter} from './dist/terminal-footer.mjs'; await terminalFooter("+JSON.stringify(agent)+")"],
  {input:JSON.stringify(data),encoding:'utf8',env:{...process.env,MEMHOLE_DB:db,CLAUDE_CONFIG_DIR:dir,AGY_STATUSLINE_DIR:dir}});
 assert.equal(run.status,0,run.stderr);
 return run.stdout.replace(/\x1b\[[0-9;]*m/g,'').trimEnd();
}

try{
 const bars=check('.',null);
 assert.equal(terminal('claude'),bars);
 assert.equal(terminal('agy'),bars);
 assert.match(bars,/3\/4 75%.*5h .*10%.*7d .*40%/);
 assert.ok(terminal('claude',20).length<=20);
 writeFileSync(paths.done,'');
 check('codex/plugin',null);
 writeFileSync(paths.request,'one\ntwo\n');
 writeFileSync(paths.done,'one');
 check('codex/plugin','mem: pending');
 writeFileSync(paths.worker,String(process.pid));
 check('codex/plugin','mem: indexing');
 assert.equal(terminal('agy'),bars.padEnd(120-'mem: indexing'.length)+'mem: indexing');
 assert.equal(terminal('claude'),bars);
 writeFileSync(paths.failed,'two 1');
 check('codex/plugin','mem: index failed');
 writeFileSync(paths.done,'two');
 check('codex/plugin','mem \u2713 ');
 console.log('Codex footer passed');
}finally{rmSync(dir,{recursive:true,force:true})}
