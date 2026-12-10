import { build } from 'esbuild';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { isPureTermModule } from './termPacks';
const ROOT=join(process.cwd(),'src');const W=process.argv[2]==='write';
const walk=(d:string,o:string[]=[])=>{for(const f of readdirSync(d)){const p=join(d,f);if(statSync(p).isDirectory()){if(f!=='test')walk(p,o)}else if(/\.tsx?$/.test(f)&&!/\.test\./.test(f)&&isPureTermModule(readFileSync(p,'utf8')))o.push(p)}return o};
const files=walk(ROOT);
const out=await build({stdin:{contents:files.map(f=>`import ${JSON.stringify('./'+relative(ROOT,f))};`).join('\n'),resolveDir:ROOT,loader:'ts'},bundle:true,write:false,format:'iife',platform:'neutral',logLevel:'silent',plugins:[{name:'s',setup(b){b.onResolve({filter:/appI18n$/},()=>({path:'s',namespace:'s'}));b.onLoad({filter:/.*/,namespace:'s'},()=>({contents:'export function addTranslations(r){for(const k in r)if(!(k in globalThis.R))globalThis.R[k]=r[k]}',loader:'js'}))}}]});
(globalThis as any).R={};new Function(out.outputFiles[0].text)();const R=(globalThis as any).R;
['en','pt','es','ar'].forEach((l,i)=>{const p=`${ROOT}/one/i18n/ui.${l}.json`;const raw=readFileSync(p,'utf8');const d=JSON.parse(raw);let n=0;for(const k of Object.keys(d.exact)){if(R[k]?.[i]){delete d.exact[k];n++}}
const s=JSON.stringify(d);console.log(l,'removed',n,'left',Object.keys(d.exact).length,'bytes',raw.length,'->',s.length);if(W)writeFileSync(p,raw.includes('\n  ')?JSON.stringify(d,null,2)+'\n':s)});
