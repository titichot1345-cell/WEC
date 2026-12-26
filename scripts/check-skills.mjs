import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseDocument} from 'yaml';
import {resolve,sep} from 'node:path';
const manifest=JSON.parse(readFileSync('docs/skills/manifest.json','utf8'));
const seen=new Set(),problems=[];
const sha=(data)=>{const b=Buffer.from(data);return createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')};
const safe=(root,path)=>{const full=resolve(root,path);if(!full.startsWith(resolve(root)+sep))throw Error('Skill reference outside root');return full};
let blocked=0;
for(const item of manifest.skills){
  const name=item.name;
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)||seen.has(name))problems.push('Invalid/duplicate name: '+name);
  seen.add(name);const root='.agents/skills/'+name;
  try{
    const text=readFileSync(root+'/SKILL.md','utf8');
    const match=text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
    if(!match)throw Error('Missing YAML frontmatter');
    const parsed=parseDocument(match[1]);if(parsed.errors.length)throw Error(parsed.errors.map(e=>e.message).join('; '));const meta=parsed.toJS();
    if(meta.name!==name||typeof meta.description!=='string'||!meta.description.trim())throw Error('Frontmatter name/description invalid');
    const upstream=item.normalized_name?text.replace(/^name: systematic-debugging$/m,'name: Systematic Debugging'):text;
    if(sha(upstream)!==item.blob_sha)throw Error('Upstream Git blob hash mismatch');
    const license='.agents/licenses/'+item.repository.replace('/','--')+'.txt';if(!existsSync(license))throw Error('License missing');
    let partial=false;
    for(const ref of item.direct_references||[]){
      if(ref.status==='not_found'){partial=true;continue;}
      const f=safe(ref.status==='quarantined_not_executed'?'.tools/skill-review/'+name:root,ref.path);
      if(!existsSync(f)||sha(readFileSync(f))!==ref.sha)throw Error('Missing/altered reference '+ref.path);
      if(ref.status==='quarantined_not_executed')partial=true;
    }
    if(partial)blocked++;
  }catch(e){problems.push(name+': '+e.message)}
}
if(seen.size!==manifest.expected_count||seen.size!==43)problems.push('Expected all 43 definitions');
const directories=readdirSync('.agents/skills',{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>d.name);
if(directories.some(d=>!seen.has(d)))problems.push('Unexpected unregistered skill directory');
console.log('Skill definitions:',seen.size,'/ 43; direct references with quarantined scripts:',blocked,'skills.');
console.log('Validated project-local YAML and Git content hashes; no global runtime registration or script execution claimed.');
if(problems.length){console.error(problems.join('\n'));process.exitCode=1}
