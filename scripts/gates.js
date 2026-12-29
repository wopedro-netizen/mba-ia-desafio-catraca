const {spawnSync}=require('child_process');
function run(cmd,args){const r=spawnSync(cmd,args,{stdio:'inherit'});if(r.status!==0)process.exit(r.status||1)}
run(process.execPath,['scripts/compose.js','up','--build','-d','--wait']);
run(process.execPath,['--test','test/api.test.js']);
