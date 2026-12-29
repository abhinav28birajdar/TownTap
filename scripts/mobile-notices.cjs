// Generate the mobile dependency inventory from the locked production dependency graph.
const {readFileSync, writeFileSync, readdirSync,existsSync} = require('node:fs');
const {join} = require('node:path');
const lock = require('../package-lock.json');
const list=new Map();
for(const [path,entry] of Object.entries(lock.packages)){
  if(!path||entry.dev||entry.link)continue;
  const name=entry.name||path.split('node_modules/').at(-1);
  const version=entry.version;
  const key=name+'@'+version;
  if(list.has(key))continue;
  const file=join(path,'package.json');
  const details=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{};
  const license=entry.license||details.license;
  const notices=existsSync(file)?readdirSync(path,{withFileTypes:true})
    .filter(f=>f.isFile()&&/^(license|licence|notice|copying)(\.(txt|md|rst))?$/i.test(f.name))
    .map(f=>f.name).sort().map(filename=>readFileSync(join(path,filename),'utf8').replace(/\r\n?/g,'\n').trim()).join('\n\n'):'';
  list.set(key,{name,version,license:typeof license==='string'?license:license?.type??'See package',notices});
}
const items=[...list.values()].sort((a,b)=>a.name===b.name?a.version.localeCompare(b.version,'en'):a.name.localeCompare(b.name,'en'));
writeFileSync('marketplace/third-party.json',JSON.stringify(items,null,1)+'\n');
console.log(items.length+' dependencies, '+items.filter(r=>r.notices).length+' with bundled notices.');
