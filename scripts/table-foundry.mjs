// SPDX-License-Identifier: Apache-2.0
// Local creator interoperability CLI. stdout is machine-readable JSON.
import {readFileSync,statSync} from 'node:fs';
import {projectFromTable,compileProject,MAX_PROJECT_BYTES} from '../game/core/table-project.js';
import {verifyPractice,PRACTICE_MAX_BYTES} from '../game/core/foundry-practice.js';
function read(path,max){
 if(typeof path!=='string'||!path)throw Error('Missing file path');
 const stat=statSync(path);if(!stat.isFile()||stat.size>max)throw Error('Invalid file or size limit exceeded');
 return readFileSync(path,'utf8');
}
try{
 const [command,arg,...extra]=process.argv.slice(2);
 if(extra.length)throw Error('Too many arguments');
 let result;
 switch(command){
  case 'template':result=compileProject(JSON.stringify(projectFromTable(arg))).project;break;
  case 'validate':{
   const p=compileProject(read(arg,MAX_PROJECT_BYTES));result={valid:true,digest:p.digest,name:p.project.name,rails:p.table.rails.length,bumpers:p.table.bumpers.length,flippers:p.table.flippers.length,routeNodes:p.table.route.points.length};break;
  }
  case 'normalize':result=compileProject(read(arg,MAX_PROJECT_BYTES)).project;break;
  case 'verify-practice':result=verifyPractice(read(arg,PRACTICE_MAX_BYTES));break;
  default:throw Error('Usage: node scripts/table-foundry.mjs template [table-id] | validate FILE | normalize FILE | verify-practice FILE');
 }
 console.log(JSON.stringify(result,null,2));
}catch(e){console.error(e.message);process.exitCode=1;}
