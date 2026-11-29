// Exercise the real answer handlers while every HTTP request remains unresolved.
const fs=require('node:fs');
const harness=fs.readFileSync(__dirname+'/verify-school.cjs','utf8').split('const keys=run')[0];
const tests=`
run('parentSession=false;chooseActivePlayer({id:"response-test",name:"Test",avatar:"🐰",schoolClasses:[1,2,3,4],preferences:{},topics:[],stickers:{}});begin("add",10)');
for(let i=0;i<9;i++){
 run('choose(answer)');assert.equal(run('phase'),'feedback');assert.equal(run('score'),i+1,'Answer feedback does not wait for API');
 tick(1200);assert.equal(run('round'),i+1);assert.equal(run('phase'),'answer','Next question works while API is unreachable');
}
run('russianClass=2;beginRussian("chk");choose(russianDeck[round][1])');assert.equal(run('phase'),'feedback');tick(1200);assert.equal(run('round'),1);assert.equal(run('phase'),'answer');
console.log('PASS local immediate answer feedback and next-question transitions with all network requests pending: math and Russian; background report saving does not block questions');
`;
new Function('require','__dirname',harness+tests)(require,__dirname);
